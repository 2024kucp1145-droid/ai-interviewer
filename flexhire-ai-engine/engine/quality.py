import re
from difflib import SequenceMatcher

def similar(text, earlier):
    def clean(value):
        s=re.sub(r"[^\w+#]+"," ",value.casefold()).strip()
        s=re.sub(r"^(please |could you |can you |tell me |describe |explain |what is |how does )+", "", s)
        return s
    a=clean(text)
    if not a:
        return False
    for other in earlier:
        b=clean(other)
        if not b or set(re.findall(r"\d+",a))!=set(re.findall(r"\d+",b)):
            continue
        if a==b or (min(len(a),len(b))>20 and a[:300]!=b[:300] and
                    SequenceMatcher(None,a[:300],b[:300]).ratio()>.92):
            return True
    return False

def levels(count, request):
    explicit = re.search(r"\b(easy|medium|hard|basic|advanced)\b", request.lower())
    if explicit and len(set(re.findall(r"easy|medium|hard",request.lower())))<=1 and not re.search(r"\b(mix|progressive|to hard|se hard)\b",request.lower()):
        return [{"basic":"easy","advanced":"hard"}.get(explicit[1],explicit[1])]*count
    want={level: int(m[1]) for level in ("easy","medium","hard") if
          (m:=re.search(r"(\d+)\s*"+level+r"\b",request.lower()))}
    if sum(want.values())==count:
        return [name for name in ("easy","medium","hard") for _ in range(want.get(name,0))]
    easy=round(.3*count)
    hard=round(.2*count)
    return ["easy"]*easy+["medium"]*(count-easy-hard)+["hard"]*hard

def grading(row):
    pts=row.get("expectedPoints") or {
        "voice":["Explains a relevant approach","Supports it with a concrete example","Explains a limitation or trade-off"],
        "repo":["Identifies the relevant code path","Proposes a compatible change","Explains a regression test"],
        "code":["Meets the input and output contract","Handles edge cases","Justifies complexity"]
    }[row["kind"]]
    level=row.get("difficulty") or "medium"
    marks=row.get("marks") or {"easy":6,"medium":10,"hard":15}[level]
    return dict(difficulty=level,marks=marks,rubric=[
        dict(criterion=p,points=marks//len(pts)+int(i<marks%len(pts))) for i,p in enumerate(pts)])
