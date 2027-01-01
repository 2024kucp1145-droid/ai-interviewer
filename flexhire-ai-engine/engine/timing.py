"""Interview clock. All instants are server monotonic seconds, never client timestamps."""
import time
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict
from fastapi import HTTPException

now = time.monotonic
GAP = 8
MIN_PROBE = 15


class Policy(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    mode: Literal["strict","flexible","section"] = "flexible"
    closing: int | None = Field(default=None,ge=0,le=900)
    resume: int | None = Field(default=None,ge=0,le=3600)
    grace: int = Field(default=0,ge=0,le=120)


def plan_config(plan):
    p=plan.timing
    total=sum(q.minutes for q in plan.items)*60
    closing=min(30,total//20) if p.closing is None else p.closing
    intro=0
    if plan.resume.enabled:
        intro=min(300,total//5) if p.resume is None else p.resume
        if intro<min(10*plan.resume.maxQuestions,total//5):
            raise HTTPException(422,"Reserve more time for the resume section.")
    core=total-closing-intro
    if core<10*len(plan.items) or any(q.minutes*60*core<10*total for q in plan.items):
        raise HTTPException(422,"Leave at least 10 seconds per core question after reserves.")
    return dict(mode=p.mode,total=total,closing=closing,resume=intro,grace=p.grace)


def allocate(rows, seconds, weights):
    prev=acc=0
    for q,w in zip(rows,weights):
        acc+=w
        end=seconds*acc//sum(weights)
        q["timeBudgetSeconds"]=end-prev
        prev=end


def setup(a, config):
    items=a["queue"]
    n=a["intro"]
    intro=config["resume"] if n else 0
    allocate(items[:n],intro,[1]*n)
    allocate(items[n:],config["total"]-config["closing"]-intro,[q["minutes"] for q in items[n:]])
    for i,q in enumerate(items):
        if i<n:q["section"]="Resume"
        else:q["section"]=q.get("section") or ("Practical" if q["mode"] in ("sql","code","debug","repo","notebook","hybrid","whiteboard") else "Interview")
    a["clock"]=dict(**config,start=None,ai=0.,credit=0.,last=None,spent=0.,limit=0.,slot=0.,turnStart=0.,
                    events=[])
    a.update(saved=None,revision=0,done=False)


def enter(a,at):
    t=a["clock"]
    idx=a["index"]
    items=a["queue"]
    if idx>=len(items):return
    q=items[idx]
    t.update(slot=at,turnStart=at)
    if t["mode"]=="section" and idx<t.get("through",0):return
    end=idx+1
    if t["mode"]=="section":
        while end<len(items) and items[end]["section"]==q["section"] and (end<a["intro"])==(idx<a["intro"]):
            end+=1
    budget=sum(item["timeBudgetSeconds"] for item in items[idx:end])
    origin=t["limit"] if t["mode"]=="flexible" else at
    t["limit"]=min(t["total"]-t["closing"],origin+budget)
    t["through"]=end


def start(a):
    t=a["clock"]
    if t["start"] is None:
        t["start"]=t["last"]=now()
        enter(a,0.)


def update(a,contact=False):
    t=a["clock"]
    if t["start"] is None or a["done"]:return
    instant=now()
    # Only an observed gap beyond the heartbeat tolerance can use the one shared allowance.
    if t["grace"] and t["last"]+GAP < min(instant,t["start"]+t["ai"]+t["credit"]+t["limit"]):
        delta=max(0.,instant-t["last"]-GAP-t.get("gapPaid",0.))
        paid=min(delta,t["grace"]-t["credit"])
        if paid and not t.get("gapPaid"):t["events"].append({"type":"heartbeat gap","turn":a["turn"]})
        t["credit"]+=paid
        t["gapPaid"]=t.get("gapPaid",0.)+paid
    if contact:t.update(last=instant,gapPaid=0.)
    t["spent"]=max(t["spent"],instant-t["start"]-t["ai"]-t["credit"])


def remaining(a):
    t=a["clock"]
    return t["limit"]-t["spent"]


def status(a):
    t=a["clock"]
    q=a["queue"][a["index"]]
    return dict(mode=t["mode"],section=q["section"],remaining=max(0,remaining(a)),
                totalRemaining=max(0,t["total"]-t["spent"]),closing=t["closing"],
                graceUsed=round(t["credit"],1),aiSeconds=round(t["ai"],1),
                heartbeatMs=3000 if t["grace"] else 12000,
                allocated=round(t["limit"]-t["slot"],1),revision=a["revision"])


def stats(a,at):
    t=a["clock"]
    q=a["queue"][a["index"]]
    return dict(section=q["section"],elapsed=round(max(0,at-t["turnStart"]),2),
                allocated=round(max(0,t["limit"]-t["slot"]),2),
                timeBudgetSeconds=q["timeBudgetSeconds"],position=a["index"]+1)


def advance(a,at,same=False):
    a.update(turn=a["turn"]+1,saved=None,revision=0,ready=-1)
    if same:
        a["clock"]["turnStart"]=at
    else:
        a["index"]+=1
        a["history"]=[]
        enter(a,at)


def summary(a,at):
    t=a["clock"]
    return dict(mode=t["mode"],total=t["total"],closing=t["closing"],elapsed=round(at,2),
                aiSeconds=round(t["ai"],2),graceUsed=round(t["credit"],2),events=t["events"],
                timedOut=sum(bool(x.get("timedOut")) for x in a["responses"]))
