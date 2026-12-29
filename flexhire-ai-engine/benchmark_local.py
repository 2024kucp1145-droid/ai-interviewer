"""Generate labelled synthetic command cases, measure output drafts, export fixtures."""
import json
from pathlib import Path
from collections import Counter
from engine.turn import Turn,handle_message
from unittest.mock import patch

def dataset():
    for count in range(3,16):
        for k in range(1,count+1):
            n=1+k%count
            for target in (3,7,12):
                for msg in (f"set question {k} to {target} minutes",f"Q{k} ka time {target} min kar do",
                            f"change q{k} time to {target} mins"):
                    yield count,msg,{"times":{k:target}},"time"
                yield count,f"Q{k} {target} min aur Q{n} lock karo",{"times":{k:target},"locked":[n]},"compound"
                yield count,f"lock Q{n}, then set Q{k} to {target} minutes",{"times":{k:target},"locked":[n]},"compound"
                yield count,f"move Q{k} to the end and last {target} min",{"order":[i for i in range(1,count+1) if i!=k]+[k],"times":{k:target}},"reorder"
            yield count,f"remove Q{k}",{"order":[i for i in range(1,count+1) if i!=k]},"delete"
            yield count,f"Q{k} lock karo aur isko unlock karo",{},"reference"
            yield count,f"show Q{k}",{"last":k},"inspect"
            yield count,f"do not delete Q{k}",{"safe":True},"negation"
        yield count,"ye wala hatao",{"order":list(range(1,count))},"reference"
        yield count,"last do hatao",{"order":list(range(1,count-1)),"confirm":count==3},"delete"

def check(n,msg,want):
    ids=list(range(1,n+1))
    order=want.get("order",ids)
    turn=Turn(message=msg,role="Backend Engineer",count=n,last=str(n),items=[
        dict(id=str(i),text=f"Question number {i}",minutes=5,kind="voice") for i in ids])
    out=handle_message(turn)
    if "last" in want:return out.get("last")==str(want["last"]) and "draft" not in out
    if want.get("safe"):return "draft" not in out
    if "fallback" in out:return False
    if bool(out.get("confirm"))!=want.get("confirm",False):return False
    draft=out.get("draft",turn.model_dump())
    rows=draft["items"]
    return (draft["count"]==len(order) and [q["id"] for q in rows]==list(map(str,order)) and
            all(q["minutes"]==want.get("times",{}).get(i,5) and q["locked"]==(i in want.get("locked",[]))
                and q["text"]==f"Question number {i}" for i,q in zip(order,rows)))

if __name__=="__main__":
    total,passed=Counter(),Counter()
    failures=[]
    with patch("engine.turn.provider",return_value="Manual"):
        for n,msg,want,group in dataset():
            total[group]+=1
            try:ok=check(n,msg,want)
            except Exception:ok=False
            if ok:passed[group]+=1
            elif len(failures)<6:failures.append((n,msg,want))
    result=dict(total=sum(total.values()),passed=sum(passed.values()),distinctMessages=len(set(r[1] for r in dataset())),
        byGroup={g:[passed[g],total[g]] for g in total},examplesFailed=failures)
    print(result)
    Path("docs/local-results.json").write_text(json.dumps(result,indent=2))
