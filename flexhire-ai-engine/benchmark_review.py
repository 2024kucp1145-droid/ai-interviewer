"""Run sequentially with the studio interpreter. No provider calls or personal data."""
import csv
import json
from pathlib import Path
from app import Question
from engine.performance import inspect_code, observation

ROOT=Path(__file__).parent/"docs"
TASKS=[
 ("Double an integer",["x*2","x+x","Math.abs(x*2)","x+2","0"],[-2,0,3],[-4,0,6]),
 ("Count array entries",["x.length","Object.keys(x).length","x.length||1","x.filter(Boolean).length","x[0]"],[[],[0],[2,3]],[0,1,2]),
 ("Reverse an ASCII string",["[...x].reverse().join('')","x.split('').reverse().join('')","x","x[0]","x.toLowerCase()"],["","Ab","cat"],["","bA","tac"]),
 ("Return true for even integers",["x%2===0","!(x&1)","x%2===1","x>0","x===0"],[-2,0,3],[True,True,False])
]


def run():
    results=[]
    for task,variants,inputs,outputs in TASKS:
        for expr in variants:
            ref=f"M{len(results)+1:02d}"
            tests=[dict(input=json.dumps(x),expected=json.dumps(y)) for x,y in zip(inputs,outputs)]
            q=Question(id=ref,text=task,kind="code",language="javascript",tests=tests,
                       minutes=2,difficulty="easy")
            text="function solve(x){return "+expr+"}"
            code=inspect_code(q,text,1)
            assert code["passed"] is not None
            rating,reason,refs=observation("Correctness",[dict(code=code,ref=ref,answer=text)])
            assert refs==[ref]
            results.append(dict(id=ref,task=task,answer=text,rating=rating,reason=reason,code=code))
    with (ROOT/"mock-evidence.json").open("w",encoding="utf8") as f:
        json.dump(results,f,indent=2)
    review=ROOT/"mock-human-review.csv"
    if not review.exists():
        with review.open("x",newline="",encoding="utf8") as f:
            w=csv.writer(f)
            w.writerow(["id","task","submission","human_rating","reason"])
            for r in results:w.writerow([r["id"],r["task"],r["answer"],"",""])
    with review.open(encoding="utf-8-sig") as f:
        rows=list(csv.DictReader(f))
    assert len(rows)==len(results)
    checked=0
    disputes=[]
    for row,r in zip(rows,results):
        assert (row["id"],row["submission"])==(r["id"],r["answer"])
        if not row["human_rating"]:continue
        assert row["human_rating"] in ("Met","Partial","Needs work","Insufficient evidence")
        checked+=1
        if row["human_rating"]!=r["rating"]:disputes.append(r["id"])
    print("Verified submissions",len(results),"Human reviews",checked,"Disputed IDs",disputes)
    if checked: print("Agreement",(checked-len(disputes))/checked)


if __name__=="__main__":run()
