"""Attempt-local, extractive interview memory. Persisted only in the encrypted journal."""
import math
import re
from collections import Counter

GROUPS = (
    "cache caching cached redis memcached",
    "database databases db sql postgresql postgres mysql relational",
    "index indexing indexes indices indexed",
    "performance latency speed faster slow p95 delays response-time",
    "testing test tests tested verify verified verification validation",
    "scaling scalable scale scalability throughput",
    "failure failures outages outage downtime recovery failover",
    "deployment deploy deployed releases rollout",
    "concurrency threads threading parallel parallelism",
    "authentication login signin auth",
    "queue queues messaging kafka rabbitmq",
    "ownership owned led lead zimmedari",
    "customer customers client clients",
    "cost costs budget expenses",
)
ALIASES = {term: group.split()[0] for group in GROUPS for term in group.split()}
STOP = set("the and you your did this that with what which for was were have has had when why how would could should from are about into explain tell give used use project our can aur hai maine kiya mein tha".split())
CLAIM = re.compile(r"\b(?:I|we|my team|maine|mene|humne|mera|hamne)\b|मैंने|हमने", re.I)
UNKNOWN = re.compile(r"\b(?:skip|no idea|don.t know|pata nahi|nahi pata|not sure)\b", re.I)


def vector(text):
    terms = re.findall(r"[\w+#-]+", text.casefold())
    counts = Counter(ALIASES.get(w, w) for w in terms if len(w) > 2 and w not in STOP)
    return {k: 1 + math.log(v) for k, v in counts.most_common(96)}


def similarity(x, y):
    dot = sum(v * y.get(k, 0) for k, v in x.items())
    return dot / math.sqrt(sum(v*v for v in x.values()) * sum(v*v for v in y.values())) if dot else 0


def skipped(text):
    return not text.strip() or bool(re.fullmatch(
        r"(?:skip(?: this)?|pass|no idea|(?:i )?don.t know|pata nahi|nahi pata)[.! ]*",
        text.strip(), re.I))


def start(room):
    names = room.get("skillNames", {})
    skills = dict.fromkeys([*names.values(), *(s for s, _ in room.get("skills", []))])
    for q in room.get("items", []):
        skills[label_for(room,q)] = None
    return dict(turns=[], doubts=[], skills={s: [] for s in skills})


def label_for(room, q):
    skill = q.get("skillId")
    if skill and skill != "core":
        return room.get("skillNames", {}).get(skill, skill)
    return room.get("questionSkills", {}).get(q.get("questionId")) or q.get("section") or "General"


def record(a, room, q, answer, unsafe, expired=False, incomplete=False):
    if "memory" not in a:
        a["memory"] = start(room)
    book = a["memory"]
    label = label_for(room, q)
    ref = "T" + str(a["turn"] + 1)
    text = answer.strip()
    eligible = bool(not incomplete and not skipped(text) and q["mode"] in ("voice", "written") and not
                    (unsafe.search(answer) or unsafe.search(q["text"])))
    row = dict(ref=ref, questionId=q["questionId"], question=q["text"], answer=answer,
               skill=label, mode=q["mode"], phase=q.get("phase") or ("resume-probe" if q.get("depth") else "resume" if q.get("skill") else "main"),
               expired=expired, summary=text[:180], claims=[], eligible=eligible)
    if eligible:
        parts = re.split(r"(?<=[.!?।])\s+|\n+", text)
        row["claims"] = [s[:240] for s in parts if CLAIM.search(s) and len(s.split()) >= 4
                         and not UNKNOWN.search(s)][:3]
        row["vector"] = vector(q["text"][:500] + " " + text[:4000])
    book["turns"].append(row)
    book["skills"].setdefault(label, []).append(ref)
    for item in book["doubts"]:
        if item.get("awaiting") == ref:
            del item["awaiting"]
            item["responses"].append(ref)
            if eligible and len(text.split()) >= 5 and not UNKNOWN.search(text):
                item["status"] = "Response recorded · review needed"


def context(a, question, answer):
    """At most two recent and two related earlier excerpts, in time order."""
    if "memory" not in a:
        return []
    rows = [x for x in a["memory"]["turns"][:-1] if x["eligible"]]
    query = vector(question[:500] + " " + answer[:1600])
    older = sorted(((similarity(query, x["vector"]), i) for i, x in enumerate(rows[:-2])), reverse=True)
    selected = [rows[i] for score, i in older if score >= .13][:2]
    result = []
    for row in rows:
        if row in selected:
            snippets = re.findall(r".{1,180}", row["answer"][:4000])
            excerpt = max(snippets, key=lambda s: similarity(query, vector(s)), default=row["summary"])
        elif row in rows[-2:]:
            excerpt = row["answer"][:420]
        else:
            continue
        result.append(dict(ref=row["ref"], question=row["question"][:180], answer=excerpt))
    return result


def flag(a, detail, prior, kind):
    book = a["memory"]
    book["doubts"].append(dict(ref=book["turns"][-1]["ref"], detail=detail, prior=prior,
        kind=kind, status="Pending", responses=[], revisited=False, awaiting="T"+str(a["turn"]+2)))


def revisit(a, answer):
    """One optional revisit only on a related later answer, within existing probe limits."""
    book = a["memory"]
    query = vector(answer[:1600])
    for item in book["doubts"]:
        if item["status"] != "Pending" or item["revisited"] or not item["responses"]:
            continue
        if similarity(query, vector(item["detail"])) >= .25:
            return item
    return None


def report(a):
    book = a["memory"]
    rows = book["turns"]
    answered = {x["ref"] for x in rows if not x.get("incomplete") and not skipped(x["answer"])}
    skills = [dict(skill=name, refs=refs, answered=len(entered), total=len(refs),
                   status="Not asked" if not refs else "Skipped" if not entered else
                          "Answered" if len(entered)==len(refs) else "Partly answered")
              for name, refs in book["skills"].items() for entered in [answered.intersection(refs)]]
    return dict(skills=skills, doubts=book["doubts"],
                turns=[{k:v for k,v in x.items() if k not in ("vector","eligible")} for x in rows])
