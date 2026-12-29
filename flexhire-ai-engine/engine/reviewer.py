"""Recruiter-only report updates. All evidence IDs are scoped to one attempt."""
import copy
import time
from typing import Literal
from fastapi import HTTPException
from pydantic import Field
from engine import performance, journal, resume, memory


class Target(resume.Report):
    attemptId:str
    version:int=Field(ge=0)
    criterionId:str


class Correction(Target):
    rating:Literal["Met","Partial","Needs work","Review","Insufficient evidence"]
    reason:str=Field(min_length=5,max_length=500)
    evidenceId:str


class Lookup(resume.Report):
    questionId:str


def lookup(req:Lookup):
    with resume.guard:
        room=resume.report_room(req)
        catalog=[dict(id=q.id,role=room["role"],text=q.text,difficulty=q.difficulty)
                 for q in room["private"].values()]
        q=room["private"].get(req.questionId)
        if q is None:raise HTTPException(404,"Unknown question.")
        matches=performance.related(catalog,room["role"],q.difficulty,q.text,q.id)
        return [dict(id=k,text=room["private"][k].text) for k in matches]


def locate(req):
    room=resume.report_room(req)
    result=next((r for r in room["reports"] if r["attemptId"]==req.attemptId),None)
    if not result or not result.get("performance"):raise HTTPException(404,"Report unavailable.")
    report=result["performance"]
    if report["version"]!=req.version:raise HTTPException(409,"Report changed. Reopen it before editing.")
    item=next((x for x in report["criteria"] if x["id"]==req.criterionId),None)
    if not item:raise HTTPException(404,"Unknown criterion.")
    return room,result,report,item


def correct(req:Correction):
    with resume.guard:
        room,result,report,item=locate(req)
        if len(req.reason.strip())<5:raise HTTPException(422,"Give a specific correction reason.")
        if req.evidenceId not in item["sources"]:raise HTTPException(422,"Select evidence from this question.")
        turn=next(t for t in result["memory"]["turns"] if t["ref"]==req.evidenceId)
        if (turn["incomplete"] or memory.skipped(turn["answer"])) and req.rating not in ("Review","Insufficient evidence"):
            raise HTTPException(422,"Incomplete evidence cannot support this rating.")
        updated=copy.deepcopy(report)
        row=next(x for x in updated["criteria"] if x["id"]==item["id"])
        updated["history"].append(dict(at=time.time(),criterion=row["id"],before=row["rating"],
            after=req.rating,previousReason=row["reason"],previousRefs=row["refs"],
            reason=req.reason.strip(),evidence=req.evidenceId))
        row.update(rating=req.rating,reason=req.reason.strip(),refs=[req.evidenceId],origin="Reviewer")
        updated["version"]+=1
        performance.refresh(updated)
        candidate={**room,"reports":[{**r,"performance":updated} if r is result else r for r in room["reports"]]}
        journal.save(("room",req.room,candidate))
        result["performance"]=updated
        return updated


def install(app):
    app.post("/api/resume/correct")(correct)
    app.post("/api/resume/related")(lookup)
