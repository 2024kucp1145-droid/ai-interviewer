"""Only execute completely understood edits. Leave free-form messages for the interpreter."""
import re

def commands(t):
    if not t.items:
        return None
    message = t.message.casefold().strip(" .!?")
    message = re.sub(r"^(?:(?:could|can|would) you |please |plz |bhai )+", "", message)
    message = re.sub(r"\s+please$", "", message)
    if t.pending:
        # Bind a bare answer only to our own, narrowly scoped clarification.
        pending = re.search(r" How many minutes for Q\d+\?$", t.pending)
        if pending and t.last in {q.id for q in t.items} and re.fullmatch(r"\d+(?:\s*(?:min|minutes?))?", message):
            message = f"it {message.split('m')[0].strip()} min"
        elif not re.match(r"(?:q\d|show |delete |move |set |make )", message):
            return None
    if re.fullmatch(r"(?:how many questions(?: are there| do we have)?|(?:abhi )?kitne (?:questions?|sawaal|sawal)(?: hai[n]?| ho gaye)?|summary|mera draft dikhao)",message):
        return {"directAnswer":f"{t.role} · {len(t.items)} questions · {sum(q.minutes for q in t.items)} min"}
    if re.fullmatch(r"(?:show|list) (?:all |my |the )?(?:draft|questions)|(?:saare )?questions dikhao",message):
        return {"operations":[dict(op="show")]}
    if not message:
        return None
    pieces = re.split(r"\s*(?:[,;]\s*(?:then\b|phir\b|aur\b|and\b)?|\band then\b|\bthen\b|\band\b|\baur\b|\bphir\b)\s*", message)
    if not 1 <= len(pieces) <= 8:
        return None
    ids = [q.id for q in t.items]
    last = t.last
    actions = []
    for phrase in pieces:
        phrase = re.sub(r"\s+", " ", phrase.strip())
        phrase = re.sub(r"^give it ", "it ",phrase)
        phrase = re.sub(r"^(?:uska|iska|usko|ise|usse|isko|its)\b", "it", phrase)
        phrase = re.sub(r"^(?:pehle|pahla)\b", "pehla", phrase)
        phrase = re.sub(r"^(?:doosra|doosre|dusre)\b", "dusra", phrase)
        phrase = re.sub(r"^(?:teesre|tisra)\b", "teesra", phrase)
        phrase = re.sub(r"\b(?:qsn|ques|sawaal|sawal)\b", "question", phrase)
        if actions and re.fullmatch(r"(?:time )?\d+ *(?:m|min|mins|minutes?)(?: karo| kar do)?|(?:easy|medium|hard)(?: karo| kar do)?",phrase):
            phrase = "it " + phrase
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
        m = re.fullmatch(r"(?:(delete|remove|lock|unlock|set|make|move|show|change) )?(?:q(?:uestion)?\s*#?(\d+)|(first|second|third|last|pehla|dusra|teesra|aakhri|isko|ye wala|it))(?: wala| question)?(?: (.*))?",phrase)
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
        tail = re.sub(r"^(?:ko |ka |ki |to )?(?:(?:difficulty|level|time|duration) )?(?:to |on )?", "", tail)
        if not verb and not actions and len(pieces)==1 and tail in ("time","duration","difficulty","level") and t.message.endswith("?"):
            row=next(q for q in t.items if q.id==k)
            return {"directAnswer":f"Q{ids.index(k)+1} · {row.minutes} min · {getattr(row,'difficulty','medium')}", "rememberIds":[k]}
        if re.fullmatch(r"(?:time|duration)(?: badlo| change karo)?",tail) and not actions and len(pieces)==1:
            return {"clarification":f"How many minutes for Q{ids.index(k)+1}?", "rememberIds":[k]}
        level = re.fullmatch(r"(easy|medium|hard|basic|advanced)(?: kar do| karo| rakho| bana do)?",tail)
        if level and verb in (None,"make","change","set"):
            actions.append(dict(op="difficulty",ids=[k],text={"basic":"easy","advanced":"hard"}.get(level[1],level[1])))
            continue
        position = re.fullmatch(r"(?:the )?(first|last|start|end|pehle|aage|q?\d+)(?: pe| par| position)?(?: le aao| rakho| karo| move karo)?",tail)
        if position and (verb=="move" or (not verb and tail.endswith(("le aao","rakho","karo")))):
            target = position[1].lstrip("q")
            pos = int(target) if target.isdigit() else len(ids) if target in ("last","end") else 1
            if not 1 <= pos <= len(ids):
                return {"clarification":"Which position in this draft?"}
            ids.remove(k)
            ids.insert(pos-1,k)
            actions.append(dict(op="reorder",ids=ids.copy()))
            continue
        time=re.fullmatch(r"(?:to |= |ko )?(\d+)\s*(?:m|min|mins|minutes?)(?: kar do| karo| rakho| do)?",tail)
        if time and verb in (None,"make","change","set"):
            actions.append(dict(op="time",ids=[k],minutes=int(time[1])))
        else:
            action=verb if not tail else None
            if not verb:
                action={"lock karo":"lock","unlock karo":"unlock","hata do":"delete","remove karo":"delete","delete kar do":"delete","hatao":"delete","delete karo":"delete","dikhao":"show"}.get(tail)
            if action=="remove":
                action="delete"
            if action not in ("lock","unlock","delete","show") or (action=="show" and len(pieces)>1):
                return None
            actions.append(dict(op=action,ids=[k]))
            if action=="delete":
                ids.remove(k)
    return {"operations":actions,"rememberIds":[last] if last in ids else [],
            "replyLanguage":"hinglish" if re.search(r"\b(ko|karo|rakho|aur|kar do|hatao)\b",message) else "en"}
