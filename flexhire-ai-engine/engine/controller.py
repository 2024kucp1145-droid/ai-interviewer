"""Deterministic interview transitions. Models suggest probes, never move the cursor."""
from typing import Literal
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from engine import memory as recall
from engine.quality import similar
import re

EDGES = {
    "PLAN":{"ASK","EVALUATE"}, "ASK":{"LISTEN"}, "LISTEN":{"EVALUATE"},
    "EVALUATE":{"PLAN","FOLLOW_UP","FINISH"}, "FOLLOW_UP":{"ASK","EVALUATE"}, "FINISH":set()
}


def move(a,state,reason):
    old=a["state"]
    if old==state:return
    if state not in EDGES[old]:
        raise HTTPException(409,"This interview has already moved to a different step.")
    a["state"]=state
    a["decisions"].append(dict(turn=a["turn"],state=state,reason=reason,second=round(a["clock"]["spent"],2)))


def listen(a,q):
    if a["state"]=="LISTEN":return
    if not q["text"].strip() or not q.get("questionId"):
        raise HTTPException(409,"Question unavailable. Contact the recruiter.")
    move(a,"ASK","Approved workspace ready")
    move(a,"LISTEN","Awaiting response")


def proceed(a,same,end,reason):
    move(a,"FINISH" if end else "FOLLOW_UP" if same else "PLAN",reason)


class Assessment(BaseModel):
    model_config=ConfigDict(extra="forbid")
    outcome:Literal["strong","partial","incorrect","unclear","conflict"]
    detail:str=Field(max_length=90)
    prior:str=Field(max_length=90)
    angle:Literal["tradeoff","scale","verification","failure","none"]


PROBES={
 "tradeoff":"What alternative did you rule out, and why?",
 "scale":"What assumption would fail first at a much larger scale?",
 "verification":"What result would convince you this approach works?",
 "failure":"How would you detect and recover from a failure?"
}


def evaluate(a,q,source,answer,model,unsafe):
    if not a["adaptive"] or not a["ai"]:return None,"Standard interview"
    if q.get("phase") or q.get("originalMode") or q["mode"] not in ("voice","written"):return None,"Recruiter review"
    if not answer.strip():return None,"Skipped"
    if len(answer.split())<5 or unsafe.search(answer) or re.search(r"\b(no idea|don.t know|pata nahi|nahi pata|skip)\b",answer,re.I):
        return None,"Insufficient evidence for a probe"
    topic=q.get("skillId","core")
    if topic=="core":topic=q["section"]
    memory=recall.context(a,q["text"],answer)
    review=model("assessment",dict(question=q["text"][:1500],skill=topic,criteria=source.expectedPoints,
        difficulty=q.get("difficulty"),answer=answer[:1600],previous=memory),Assessment)
    if review is None:return None,"AI unavailable · recruiter review"
    if review.outcome in ("incorrect","unclear"):return None,review.outcome+" · move on"
    if a["topics"].get(topic,0)>=2:return None,"Topic depth limit"
    detail=review.detail.strip()
    if len(detail)<3 or detail.casefold() not in answer[:1600].casefold() or unsafe.search(detail):
        return None,"Unverified reference · move on"
    earlier=None
    revisit=recall.revisit(a,answer) if review.outcome=="strong" else None
    if revisit:
        prompt=f'How does this example relate to your earlier point about “{revisit["detail"]}”?'
        reason="Revisit pending clarification"
    elif review.outcome=="conflict":
        prior=review.prior.strip()
        if len(prior)<3 or not any(prior in m["answer"] for m in memory) or unsafe.search(prior) or prior.casefold()==detail.casefold():
            return None,"No verified earlier reference"
        earlier=next(m["ref"] for m in memory if prior in m["answer"])
        prompt=f'Earlier you mentioned “{prior}”, and now “{detail}”. Were these different situations?'
        reason="Possible inconsistency · clarify without penalty"
    elif review.outcome=="partial":
        prompt=f'Could you give one concrete example of what you meant by “{detail}”?'
        reason="Partial evidence · simpler clarification"
    elif review.angle in PROBES:
        prompt=f'You mentioned “{detail}”. '+PROBES[review.angle]
        reason="Strong evidence · deeper "+review.angle
    else:return None,"No useful probe"
    seen=[x["question"] for x in a["responses"]]+[x["text"] for x in a["queue"]]
    if similar(prompt,seen) or any(prompt.split("”. ")[-1] in x for x in seen):
        return None,"Repeated probe suppressed"
    if revisit:
        revisit.update(revisited=True,awaiting="T"+str(a["turn"]+2))
    elif review.outcome in ("conflict","partial"):
        recall.flag(a,detail,earlier,review.outcome)
    a["topics"][topic]=a["topics"].get(topic,0)+1
    return prompt,reason


def transition_line(a):
    if a["queue"][a["index"]].get("phase"):return "Let’s look at that a little more closely."
    if not a["responses"]:return "Let’s begin."
    last=a["responses"][-1]
    if last.get("timedOut"):return "Time is up for that part. Let’s move on."
    if not last["answer"]:return "We can move on."
    if last["section"]!=a["queue"][a["index"]]["section"]:return "Thanks. Let’s switch topics."
    return ["Thank you. Here’s the next question.","Let’s continue.","Thanks for walking me through that."][a["index"]%3]
