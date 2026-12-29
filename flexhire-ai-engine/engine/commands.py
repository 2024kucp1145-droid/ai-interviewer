"""Only execute completely understood edits. Leave free-form messages for the interpreter."""
import re

def commands(t):
    if not t.items or t.pending:
        return None
    pieces = re.split(r"\s*(?:[,;]\s*(?:then\b|phir\b|aur\b|and\b)?|\band then\b|\bthen\b|\band\b|\baur\b|\bphir\b)\s*", t.message.casefold().strip(" .!"))
    if not 1 <= len(pieces) <= 8:
        return None
    ids = [q.id for q in t.items]
    last = t.last
    actions = []
    for phrase in pieces:
        m = re.fullmatch(r"(?:set |make |change )?(?:total |duration |time )(\d+) (?:min|minutes?)(?: kar do| rakho)?", phrase)
        if m:
            actions.append(dict(op="time",minutes=int(m[1])))
            continue
        m = re.fullmatch(r"(?:move )?coding(?: questions?| wale)? (?:to the )?end(?: mein| me)?(?: rakho)?",phrase)
        if m:
            code={q.id for q in t.items if q.kind=="code"}
            ids.sort(key=lambda k:k in code)
            actions.append(dict(op="reorder",ids=ids.copy()))
            continue
        m = re.fullmatch(r"(?:(delete|remove|lock|unlock|set|make|move|show|change) )?(?:q(?:uestion)?\s*#?(\d+)|(first|second|third|last|pehla|dusra|teesra|aakhri|isko|ye wala|it))(?: wala| question)?(?: ka time| time)?(?: (.*))?",phrase)
        if not m:
            return None
        verb,num,word,tail = m.groups()
        tail=tail or ""
        if word in ("it","isko","ye wala"):
            if last not in ids:
                return {"clarification":"Which question do you mean?"}
            k=last
        else:
            n=int(num) if num else dict(first=1,second=2,third=3,last=len(ids),pehla=1,dusra=2,teesra=3,aakhri=len(ids))[word]
            if not 1<=n<=len(ids):
                return {"clarification":"Which question number? That position is not in the draft."}
            k=ids[n-1]
        last=k
        time=re.fullmatch(r"(?:to |= |ko )?(\d+)\s*(?:m|min|mins|minutes?)(?: kar do| karo| rakho)?",tail)
        if time and verb in (None,"make","change","set"):
            actions.append(dict(op="time",ids=[k],minutes=int(time[1])))
        elif verb=="move" and tail in ("to end","to the end","last","first","to the start"):
            ids.remove(k)
            ids.insert(0 if tail in ("first","to the start") else len(ids),k)
            actions.append(dict(op="reorder",ids=ids.copy()))
        else:
            action=verb if not tail else None
            if not verb:
                action={"lock karo":"lock","unlock karo":"unlock","hatao":"delete","delete karo":"delete","dikhao":"show"}.get(tail)
            if action=="remove":
                action="delete"
            if action not in ("lock","unlock","delete","show") or (action=="show" and len(pieces)>1):
                return None
            actions.append(dict(op=action,ids=[k]))
            if action=="delete":
                ids.remove(k)
    return {"operations":actions}
