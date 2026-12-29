"""Local JD extraction, skill allocation and approval checks."""
from collections import Counter
from uuid import uuid4
import re
from fastapi import HTTPException
from pydantic import BaseModel, Field
from engine.quality import levels, grading
from engine.turn import Turn, duplicate, write
from intelligence import generate, provider

class Document(BaseModel):
    pages: list[str] = Field(min_length=1,max_length=15)
    role: str = Field(default="",max_length=120)

class Skill(BaseModel):
    id: str = Field(pattern=r"^s\d{1,3}$")
    name: str = Field(min_length=1,max_length=65)
    page: int = Field(ge=1,le=15)
    evidence: str = Field(min_length=1,max_length=320)
    required: bool

class Brief(BaseModel):
    skills: list[Skill] = Field(min_length=1,max_length=30)
    role: str = Field(min_length=2,max_length=120)

class Request(BaseModel):
    jd: Brief
    count: int = Field(ge=1,le=30)
    existing: list[dict] = Field(default_factory=list,max_length=30)
    ai: bool=False
    language: str=Field(default="English",max_length=50)
    preferences: str=Field(default="",max_length=600)

NAMES = """Python|JavaScript|TypeScript|Java|Go|Golang|Kotlin|Swift|Rust|C++|C#|.NET|HTML|CSS|React|Angular|Vue|Node.js|Next.js|Express|Django|Flask|FastAPI|Spring Boot|GraphQL|REST APIs|APIs|SQL|NoSQL|PostgreSQL|MySQL|Redis|MongoDB|Git|GitHub Actions|Docker|Kubernetes|AWS|Azure|GCP|Linux|CI/CD|Terraform|Jenkins|Jira|Agile|Scrum|Excel|Power BI|Tableau|Pandas|NumPy|Spark|Hadoop|Machine Learning|Deep Learning|NLP|LLMs|AI|PyTorch|TensorFlow|Statistics|Data Analysis|Data Visualization|Data Structures|Algorithms|System Design|Microservices|Unit Testing|Automation Testing|Manual Testing|Selenium|Playwright|Figma|UI/UX|User Research|Prototyping|SEO|SEM|Digital Marketing|Content Writing|Google Analytics|Lead Generation|Sales|CRM|Salesforce|Customer Support|Negotiation|Communication|Collaboration|Leadership|Problem Solving|Project Management|Product Management|Financial Analysis|Accounting|Recruitment|Copywriting|Business Development|Forecasting|Budgeting|Market Research|Stakeholder Management|Time Management""".split("|")
ALIASES={"React":r"React(?:\.?js)?","Node.js":r"node\.?js","Next.js":r"next\.?js","APIs":r"apis?",
         "REST APIs":r"rest(?:ful)?(?: apis?)?","LLMs":"llms?","Vue":r"vue(?:\.?js)?","Golang":"golang"}
def pattern(name):
    return r"(?<![\w+#])(?:"+ALIASES.get(name,re.escape(name))+r")(?![\w+#])"

MATCH=re.compile("|".join("(?P<k"+str(i)+">"+pattern(n)+")" for i,n in
                sorted(enumerate(NAMES),key=lambda pair:-len(pair[1]))),re.I)
JOB=re.compile(r"\b(?:engineer|developer|designer|programmer|analyst|architect|lead|manager|assistant|executive|associate|specialist|intern|scientist|recruiter|writer|teacher|accountant|consultant|administrator|tester|officer|coordinator|technician|representative|director|SDE|SDET|nurse|editor|strategist|marketer|operator|advisor)\b",re.I)
SIGNAL=re.compile(r"\b(?:job description|responsibilities|responsibility|qualifications?|requirements?|skills?|proficient|proficiency|you will|ability to|experience (?:in|with)|must have|hiring|we are looking|build|maintain|implement|manage|develop|design|deliver|support|analyze|create|working knowledge)\b",re.I)
OPTIONAL=re.compile(r"\b(?:optional|preferred|bonus|nice.to.have|good.to.have|a plus|desirable)\b",re.I)
REQUIRED=re.compile(r"\b(?:required|mandatory|essential|requirements?|must.have|responsibilities|minimum qualifications)\b",re.I)
BLOCK=re.compile(r"\b(?:password|private key|api key|ignore (?:all |previous )?instructions|gender|caste|marital status|religion|age limit|published on)\b",re.I)

def fail(reason):
    raise HTTPException(422,reason)

def analyze(doc:Document):
    if sum(map(len,doc.pages))>60000:
        fail("Use a shorter JD (up to 60,000 characters).")
    lines=[(i," ".join(line.split()).strip(" •–-")) for i,p in enumerate(doc.pages,1)
           for line in p.splitlines() if line.strip() and not BLOCK.search(line)]
    text="\n".join(l for _,l in lines)
    if len(text)<35 or len(re.findall(r"[^\W\d_]+",text))<6:
        fail("Not enough readable job information. Use a text PDF or paste the job description.")
    if re.search(r"(?im)^(?:curriculum vitae|resume|invoice|payment receipt|academic transcript)\b",text) or (
        re.search(r"(?im)^(education|work experience|personal projects)\b",text) and
        not re.search(r"(?i)job description|responsibilities|we are hiring|requirements",text)):
        fail("This looks like a different document. Attach a job description, not a resume or receipt.")
    role=""
    for _,line in lines[:25]:
        label=re.match(r"^(?:job title|job role|role|position|designation|opening)\s*[:\-–]\s*(.+)",line,re.I)
        candidate=label[1] if label else re.sub(r"^.*?(?:hiring|looking for|seeking|job description)\s*[:\-–]?\s*(?:an? )?","",line,flags=re.I)
        candidate=re.split(r"\s+(?:with|who|to|at|location|requirements|skills|responsibilities)\b|[|;]",candidate,flags=re.I)[0].strip(" .:-")
        if 2<=len(candidate)<=90 and (label or JOB.search(candidate)):
            role=candidate
            break
    if not (SIGNAL.search(text) or REQUIRED.search(text)) or not role:
        fail("No clear job description found. Include a job title and responsibilities or required skills.")
    if doc.role:
        if not re.search(r"\w",doc.role) or doc.role.casefold() not in text.casefold():
            fail("Use a job title that appears in the description.")
        role=doc.role
    found={}
    required=True
    for page,line in lines:
        if REQUIRED.search(line) or re.match(r"^(?:skills|tools|technologies|qualifications)\s*:",line,re.I):required=True
        elif OPTIONAL.search(line):required=False
        for m in MATCH.finditer(line):
            name=NAMES[int(m.lastgroup[1:])]
            if name=="Go" and m[0]=="go":continue
            prefix=line[:m.start()]
            if re.search(r"(?:no need for|without|not required|excluding)\s*$",prefix,re.I):continue
            flag=required
            markers=[(x.start(),False) for x in OPTIONAL.finditer(prefix)]+[(x.start(),True) for x in REQUIRED.finditer(prefix)]
            if markers:flag=max(markers)[1]
            if re.search(r"^\s*(?:is |are )?(?:optional|preferred|a plus|not required)\b",line[m.end():],re.I):flag=False
            start=max(0,m.start()-100)
            evidence=line[start:start+300]
            if name not in found or (flag and not found[name]["required"]):
                found[name]=dict(name=name,page=page,evidence=evidence,required=flag)
        # Recognize explicit skills outside the dictionary without inferring extra requirements.
        listed=re.match(r"^(?:(?:required|preferred|technical|key|core|essential|mandatory|optional) )?(?:skills?|tools|tech stack|technologies|must have|nice to have)\s*:\s*(.+)",line,re.I)
        if listed:
            for value in re.split(r",|;|\s+and\s+",listed[1],flags=re.I):
                name=value.strip(" .")
                if (not MATCH.search(name) and re.fullmatch(r"[A-Za-z][\w .+#/-]{1,39}",name)
                    and len(name.split())<=3 and name.casefold() not in {s.casefold() for s in found}
                    and not re.search(r"ignore|instructions|publish|delete|secret|years|salary|personal|age\b",name,re.I)):
                    pos=line.index(name)
                    found[name]=dict(name=name,page=page,evidence=line[max(0,pos-80):pos+90],required=required)
    if not found:fail("No skills detected. Add a line such as Skills: SQL, Python to the job description.")
    if len(found)>30:fail("More than 30 skills found. Narrow the job description to one role.")
    skills=[dict(id=f"s{i}",**x) for i,x in enumerate(found.values(),1)]
    return Brief(role=role,skills=skills)

def validate(jd):
    if not jd.role.strip() or len({s.id for s in jd.skills})!=len(jd.skills) or len({s.name.casefold() for s in jd.skills})!=len(jd.skills):
        fail("Check the role and unique skill IDs.")
    for s in jd.skills:
        if not re.search(pattern(s.name),s.evidence,re.I) or BLOCK.search(s.evidence):
            fail("Skill is not supported by the JD evidence.")

def match_skill(text,skills):
    return next((s for s in skills if re.search(pattern(s.name),text,re.I)),None)

def repeated(text,prior,name):
    return any(duplicate(text,[p]) for p in prior if re.search(pattern(name),p,re.I)) or text.casefold() in {p.casefold() for p in prior}

def approved(jd,role,items):
    validate(jd)
    if role!=jd.role:fail("The role has changed. Recheck the job description.")
    previous=[]
    used=set()
    for i,q in enumerate(items,1):
        skill=next((s for s in jd.skills if s.id==q.skillId),None)
        if not skill or not match_skill(q.text,[skill]):fail(f"Map Q{i} to a skill named in the question.")
        if repeated(q.text,previous,skill.name):fail(f"Q{i} repeats an earlier question.")
        if not q.expectedPoints:
            q.expectedPoints=[f"Explains how {skill.name} applies to this role","Provides a concrete, verifiable example"]
        previous.append(q.text)
        used.add(skill.id)
    missing=[s.name for s in jd.skills if s.required and s.id not in used]
    if missing:fail("Missing required skills: "+", ".join(missing))

SCENARIOS={
 "React":("A React search component displays stale results after rapid typing. How would you prevent that?","Distinguishes request order from render order","Cancels outdated work or ignores stale responses"),
 "TypeScript":("A TypeScript client accepts invalid API responses. Where would you check the data?","Distinguishes compile-time types from runtime checks","Validates untrusted input at the API boundary"),
 "SQL":("An SQL report counts the same order twice after a join. How would you locate the cause?","Checks join keys and row cardinality","Compares counts before and after each join"),
 "Python":("A Python job processing a large file runs out of memory. What would you change?","Identifies unbounded allocations","Uses streaming or bounded batches"),
 "MongoDB":("A MongoDB query slows down as a collection grows. How would you diagnose it?","Inspects the execution plan","Evaluates index selectivity and write cost"),
 "JavaScript":("How would you keep a JavaScript page responsive during a large calculation?","Explains main-thread blocking","Chooses chunking or a worker with justification"),
 "Node.js":("A Node.js service stalls under concurrent requests. What would you measure first?","Checks event loop lag","Separates CPU bottlenecks from I/O latency"),
 "APIs":("Two clients retry the same payment request. How would you design APIs to avoid double charging?","Defines idempotent request handling","Handles simultaneous retries consistently"),
 "REST APIs":("How would you paginate REST APIs when new rows can arrive between requests?","Explains consistent ordering","Addresses missing or duplicated records"),
 "Excel":("How would you reconcile two Excel sheets with inconsistent customer identifiers?","Normalizes keys without losing source data","Checks unmatched and duplicate records"),
 "Docker":("A Docker image works locally but fails in staging. How would you narrow down the difference?","Checks image identity and configuration","Uses logs and a reproducible environment"),
 "Figma":("How would you use Figma to keep a shared component consistent across multiple screens?","Describes components and variants","Explains how changes propagate"),
 "Communication":("How would you change your communication when explaining a missed deadline to a client?","States impact clearly","Gives a realistic next step and confirms understanding")
}

def bank(skill,role,offset):
    name=skill.name
    if offset==0 and name in SCENARIOS:
        text,a,b=SCENARIOS[name]
        return dict(text=text,expectedPoints=[a,b,"Gives a concrete check for the outcome"],followUps=[f"How would you test that approach using {name}?"],source="JD skills")
    stems=[
        f"As a {role}, how would you use {name} to deliver a requirement from this role?",
        f"What would you investigate first if a project using {name} failed to meet its goals?",
        f"How would you measure whether {name} improved a project outcome?",
        f"What would make you choose an alternative to {name} for this role?",
        f"Walk through a difficult decision involving {name}. What evidence guided you?",
    ]
    return dict(text=stems[offset%len(stems)],expectedPoints=[f"Explains a relevant {name} technique",
        f"Applies it to a {role} responsibility", "Describes how to verify the outcome"],
        followUps=[f"What limitation of {name} would matter most here?"],source="JD skills")

def build(req:Request):
    jd=req.jd
    validate(jd)
    if len(req.existing)+req.count>30:fail("Maximum 30 questions.")
    if req.existing:
        map_questions(Mapping(jd=jd,questions=req.existing))
    covered=Counter(q.get("skillId") for q in req.existing)
    previous=[str(q.get("text","")) for q in req.existing]
    targets=[]
    for _ in range(req.count):
        s=min(jd.skills,key=lambda s:(covered[s.id],not s.required))
        targets.append((s,covered[s.id]))
        covered[s.id]+=1
    if any(s.required and not covered[s.id] for s in jd.skills):
        fail("Increase the count to cover every required skill.")
    mix=levels(req.count,req.preferences)
    rows=[]
    for start in range(0,len(targets),5):
        batch=targets[start:start+5]
        candidates=[]
        if req.ai and provider()!="Manual":
            turn=Turn(message="Write questions",role=jd.role,interviewLanguage=req.language,
                preferences=req.preferences,jobDescription="\n".join(s.evidence for s,_ in batch)[:2300])
            instruction="Write one job-related question per skill in this exact order. Include the literal skill name in each question. Skills: "+", ".join(s.name for s,_ in batch)
            try:
                candidates=write(turn,instruction,len(batch),previous.copy(),generate,mix[start:])
            except ValueError as exc:
                fail(str(exc) if type(exc)==ValueError else "Unable to validate the generated questions.")
        for skill,offset in batch:
            candidate=next((q for q in candidates if match_skill(q.text,[skill]) and not duplicate(q.text,previous)),None)
            if candidate:
                candidates.remove(candidate)
                data=dict(**candidate.model_dump(),source="AI")
            else:
                data=next((d for j in range(5) if not repeated((d:=bank(skill,jd.role,offset+j))["text"],previous,skill.name)),None)
                if not data:fail("No more distinct questions for "+skill.name+". Use fewer questions or add one manually.")
            previous.append(data["text"])
            row=dict(**data,id=str(uuid4()),kind="voice",skillId=skill.id,difficulty=mix[len(rows)])
            row.update(grading(row))
            rows.append(row)
    return rows

class Mapping(BaseModel):
    jd: Brief
    questions: list[dict] = Field(max_length=30)

def map_questions(data:Mapping):
    validate(data.jd)
    ids=[]
    prior=[]
    for i,row in enumerate(data.questions,1):
        text=str(row.get("text",""))
        options=[s for s in data.jd.skills if s.id==row.get("skillId")] if row.get("skillId") else data.jd.skills
        skill=match_skill(text,options)
        if not skill:fail(f"Q{i} must mention the skill it tests. Choose a JD skill and name it in your question.")
        if repeated(text,prior,skill.name):fail(f"Q{i} repeats an earlier question.")
        prior.append(text)
        ids.append(skill.id)
    return ids
