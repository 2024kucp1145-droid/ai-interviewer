"""Sequential synthetic checks. No customer records, no model calls."""
import itertools
import json
import random
import statistics
from types import SimpleNamespace

from app import Question
from engine import performance, resume


def choices(n, multi):
    rng = random.Random(813 + multi)
    for i in range(n):
        size = rng.randint(3, 8)
        options = [f"Choice {j}" for j in range(size)]
        keys = rng.sample(range(size), rng.randint(2, size - 1) if multi else 1)
        selection = list(reversed(keys))
        if i % 4 == 1:
            selection = [next(j for j in range(size) if j not in keys)]
        elif i % 4 == 2:
            selection = selection[:-1] if multi else [(keys[0]+1) % size]
        elif i % 4 == 3:
            selection = []
        mode = "multi" if multi else "mcq"
        answer, verdict = resume.scored(dict(mode=mode,options=options),
                                        SimpleNamespace(correct=keys), "", selection)
        label = ["Met","Needs work","Needs work","Insufficient evidence"][i % 4]
        actual = performance.observation("Correctness",[dict(ref="T1",answer=answer,auto=verdict)])[0]
        yield label == actual


def programs():
    rng = random.Random(721)
    tasks = [
        ("Sum integers", "x.reduce((a,b)=>a+b,0)", sum),
        ("Count integers", "x.length", len),
        ("Maximum integer", "Math.max(...x)", max),
        ("Minimum integer", "Math.min(...x)", min),
        ("Floor the mean", "Math.floor(x.reduce((a,b)=>a+b,0)/x.length)", lambda x:sum(x)//len(x)),
        ("Number of distinct integers", "new Set(x).size", lambda x:len(set(x))),
        ("Count positive integers", "x.filter(v=>v>0).length", lambda x:sum(v>0 for v in x)),
        ("Count even integers", "x.filter(v=>v%2===0).length", lambda x:sum(v%2==0 for v in x)),
    ]
    for (title,expr,oracle),batch in itertools.product(tasks,range(5)):
        inputs = [[0],[-2,2],[2,2,3],[-1,-1,-1,-1]] + [
            [rng.randint(-20,20) for _ in range(rng.randint(1,16))] for _ in range(6)]
        tests = [dict(input=json.dumps(x),expected=json.dumps(oracle(x))) for x in inputs]
        q = Question(id=f"q{batch}",text=title,kind="code",language="javascript",
                     tests=tests,minutes=3,difficulty="easy")
        for suffix, expected in [("", "Met"),("+1","Needs work"),("+(x.length===1?1:0)","Partial")]:
            text = "function solve(x){return ("+expr+")"+suffix+"}"
            code = performance.inspect_code(q,text,1)
            rating = performance.observation("Correctness",[dict(ref="T1",answer=text,code=code)])[0]
            expected_passes = {"Met":10,"Needs work":0,"Partial":sum(len(x)!=1 for x in inputs)}
            yield rating == expected and code["passed"] == expected_passes[expected]


if __name__ == "__main__":
    passed = True
    for name, stream in [("MCQ",choices(5000,False)),("Multi",choices(5000,True)),
                         ("JS submissions",programs())]:
        rows = list(stream)
        rate = statistics.mean(rows)
        print(f"{name}: {sum(rows)}/{len(rows)} ({rate:.2%})",flush=True)
        passed &= rate > .9
    raise SystemExit(0 if passed else 1)
