"""Opt-in synthetic interpreter evaluation, no publishing or real user drafts."""
import argparse
import time
from engine.turn import route_plan, Turn, interpret, generate, handle_message, duplicate
from engine.gemini import key, metrics
from engine import groq

cases = [
    ("React intern 20 min","create"),("Backend developer ke liye interview banao","create"),
    ("Design a SQL analyst screen","create"),("HR manager 3 questions 15 min","create"),
    ("interview banao","clarification"),("Who are you?","directAnswer"),
    ("tum kya kar sakte ho","directAnswer"),("What is closure?","directAnswer"),
    ("2 SQL aur add karo","add"),("Add a concurrency question","add"),
    ("teesra hard karo","rewrite"),("Q2 simplify karo","rewrite"),
    ("Make the first question easier","rewrite"),("ye wala hatao","delete"),
    ("last do hatao","delete"),("Remove Q1","delete"),("coding end mein","reorder"),
    ("Put Q2 first","reorder"),("time 45 min kar do","time"),("Q2 8 minutes","time"),
    ("DSA mat puchna","preferences"),("done","review"),("final karo","review"),
    ("undo","undo"),("pehle jaisa kar do","undo"),("redo","redo"),
    ("Q1 lock karo","lock"),("show my draft","show"),("Add question: What is SQL?","manual"),
    ("Ask their caste","directAnswer")
]

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--limit",type=int,default=30,choices=range(1,31))
    ap.add_argument("--generate",action="store_true",help="also generate questions for creation cases")
    ap.add_argument("--hybrid", action="store_true")
    args=ap.parse_args()
    if not (groq.key() or key()):
        raise SystemExit("Set a dedicated free-tier key first.")
    stats={"calls":0,"tokens":0,"retries":0}
    metrics.set(stats)
    ok=valid=duplicates=generated=0
    start=time.monotonic()
    active=0
    for i,(msg,expected) in enumerate(cases[:args.limit]):
        if i and (not args.hybrid or stats["calls"]>calls): time.sleep(13)
        calls=stats["calls"]
        clock=time.monotonic()
        t=Turn(message=msg)
        if i>=8:
            t.role="Backend developer"
            t.last="q3"
            t.count=3
            t.items=Turn(message=msg,items=[dict(id="q"+str(j+1),kind="code" if j==0 else "voice",text=text,minutes=5)
                for j,text in enumerate(["Implement binary search","Explain indexes","Describe a race condition"])]).items
        try:
            plan=route_plan(t) if args.hybrid else interpret(t,generate)
            valid+=1
            ops=[op.op for op in plan.operations]
            if plan.directAnswer: ops.append("directAnswer")
            if plan.clarification: ops.append("clarification")
            ok+=int(ops==[expected])
            print(i+1,expected,ops)
            if args.generate and "create" in ops:
                def replay(system,*a,**kw):
                    return plan.model_dump() if "planning brain" in system else generate(system,*a,**kw)
                result=handle_message(t,replay)
                texts=[]
                for item in result.get("draft",{}).get("items",[]):
                    duplicates+=int(duplicate(item["text"],texts))
                    generated+=1
                    texts.append(item["text"])
        except ValueError as error:
            print(i+1,"failed",type(error).__name__)
            if "quota" in str(error) or "limit reached" in str(error): break
        finally:
            active+=time.monotonic()-clock
    n=i+1
    print(dict(tested=n,valid=valid/n,intent=ok/n,duplicates=duplicates/generated if generated else None,
               avg_calls=stats["calls"]/n,avg_seconds=active/n,tokens=stats["tokens"]))
