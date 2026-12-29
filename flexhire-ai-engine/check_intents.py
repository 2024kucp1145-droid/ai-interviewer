# First-pass extra intent set. Does not run or approve edits.
import time
from engine.turn import route_plan,Turn
from engine.gemini import metrics
from engine import groq

cases=[
("Build an onsite for a data engineering intern with four SQL questions","create"),
("Can you explain what this tool can help me with?","directAnswer"),
("How should we screen a junior designer without a whiteboard?","directAnswer"),
("Add two more scenario questions on monitoring services","add"),
("Make the question about database indexes more practical","rewrite"),
("Don't delete anything, tell me what question two measures","directAnswer|show"),
("Unlock Q3","unlock"),
("Q2 ka time 9 min karo","time"),
("move Q3 to the start","reorder"),
("lock Q3 and Q1 8 min","lock,time"),
("set question 1 to 3 minutes, then lock q2","time,lock"),
("duration 36 min","time"),
("Q1 hatao aur last 4 minutes","delete,time"),
("second wala 10 min kar do","time"),
("show Q2","show"),
("first lock karo","lock"),
("move coding questions to the end","reorder"),
("Manual: How do you test an API timeout?","manual"),
("isko hatao","delete"),
("delete last two questions","delete")]
if __name__=="__main__":
    if not groq.key():raise SystemExit("Needs Groq")
    stats=dict(calls=0,tokens=0,retries=0)
    metrics.set(stats)
    good=0
    for i,(text,expect) in enumerate(cases):
        t=Turn(message=text)
        if i>=3:
            t.role="Software engineer"
            t.count=3
            t.last="id2"
            t.items=Turn(message=text,items=[dict(id="id"+str(j),kind="code" if j==1 else "voice",text=q,minutes=3) for j,q in enumerate(["How do database indexes work?","Sum positive numbers","Describe production monitoring"])]).items
        start=stats["calls"]
        try:
            p=route_plan(t)
            actual=",".join(op.op for op in p.operations) or ("directAnswer" if p.directAnswer else "clarify")
        except (ValueError,AttributeError):
            actual="failed"
        good+=int(actual in expect.split("|"))
        print(i+1,expect,actual,flush=True)
        if stats["calls"]>start:time.sleep(13)
    print(good,len(cases),stats)
