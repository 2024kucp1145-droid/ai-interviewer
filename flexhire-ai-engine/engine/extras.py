"""Standalone authoring and interview rehearsal endpoints."""
from pathlib import Path
import json
import re
import subprocess
import sys
from collections import OrderedDict
from threading import BoundedSemaphore
from fastapi import HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from intelligence import generate, provider
from judge import parse, canonical, isolated_command
from engine.quality import similar

ROOT = Path(__file__).resolve().parents[1]
PDFJS = ROOT.parent / "node_modules/pdfjs-dist/build"
checks = OrderedDict()
runner = BoundedSemaphore(1)


class Test(BaseModel):
    input: str = Field(min_length=1,max_length=3000)
    expected: str = Field(min_length=1,max_length=3000)


class Task(BaseModel):
    text: str = Field(min_length=3,max_length=3000)
    tests: list[Test] = Field(min_length=1,max_length=12)


class Created(Task):
    solution: str = Field(min_length=10,max_length=10000)


class Prompt(BaseModel):
    text: str = Field(min_length=3,max_length=1500)


class Response(BaseModel):
    question: str = Field(min_length=5,max_length=450)
    focus: str = Field(min_length=2,max_length=150)


class Answer(BaseModel):
    role: str = Field(max_length=120)
    question: str = Field(max_length=3000)
    answer: str = Field(min_length=3,max_length=3000)
    previous: list[str] = Field(default_factory=list,max_length=3)
    priorAnswers: list[str] = Field(default_factory=list,max_length=3)
    suggestions: list[str] = Field(default_factory=list,max_length=3)
    language: str = Field(default="English",max_length=50)


def identity(item):
    task=Task.model_validate(item)
    return canonical(dict(text=task.text.strip(),tests=[dict(input=c.input.strip(),expected=c.expected.strip()) for c in task.tests]))


def is_checked(item):
    return identity(item) in checks


def validate_cases(task):
    try:
        inputs = [canonical(parse(t.input)) for t in task.tests]
        for t in task.tests:
            parse(t.expected)
    except (ValueError, RecursionError):
        raise HTTPException(422,"Test entries must be valid JSON.")
    if len(set(inputs)) != len(inputs):
        raise HTTPException(422,"Each input must be unique.")


def clean_solution(solution):
    source=solution.strip()
    fenced=re.fullmatch(r"`{3}(?:javascript|js)?\s*(.*?)\s*`{3}",source,re.I|re.S)
    if fenced:
        source=fenced[1]
    if "\\n" in source and "\n" not in source and not re.search(r"""['"/]""",source):
        source=source.replace("\\n","\n")
    return source

def check(task, solution):
    validate_cases(task)
    if not runner.acquire(False):
        raise HTTPException(429,"A verification is running. Try again shortly.")
    try:
        request = json.dumps(dict(code=clean_solution(solution),tests=task.model_dump()["tests"])).encode()
        run = subprocess.run(isolated_command(),input=request,
                             capture_output=True,timeout=5)
        if run.returncode:
            raise HTTPException(503,"Coding verification is unavailable. Your draft is unchanged.")
        rows=json.loads(run.stdout)
        failed=[i+1 for i,row in enumerate(rows) if not row.get("ok")]
        if rows and all("error" in row for row in rows):
            raise HTTPException(422,"Reference did not run. Use a single-line plain JavaScript function solve(input), without markdown or imports.")
        if len(rows)!=len(task.tests) or failed:
            raise HTTPException(422,"Reference solution disagreed with tests "+str(failed)+". Review the task and outputs.")
        checks[identity(task)]=True
        if len(checks)>80:
            checks.popitem(last=False)
        return {"verified":True,"passed":len(rows)}
    except (ValueError,subprocess.TimeoutExpired):
        raise HTTPException(422,"Reference run stopped. Check complexity and input format.")
    finally:
        runner.release()


def model(name, data, schema):
    prompt=(ROOT/"engine/prompts"/(name+".v1.md")).read_text(encoding="utf8")
    try:
        return schema.model_validate(generate(prompt,data,schema.model_json_schema(),2200 if name!="probe" else 350))
    except ValueError as e:
        raise HTTPException(422,str(e) if type(e) is ValueError else "Invalid AI output. Retry with a more specific description.")


def coding_brief(role, level, message, previous, original=""):
    """Keep unrelated sections of a mixed interview out of the coding subtask."""
    brief = message.partition("Brief: ")[2] or message
    sections = re.split(r"[;\n]|[.!?]\s+|,\s+|\s+(?:and|aur)\s+(?=\d+|one |two |three |five )", brief, flags=re.I)
    details = []
    for part in sections:
        part = re.sub(r"^.*?\b(?:coding (?:problem|question|task)|dsa question)\s+(?:on|about|using|to)\s+", "", part, flags=re.I)
        if re.search(r"\b(?:interview|mcqs?|multiple choice|verbal|spoken|follow[- ]?ups?|questions?|minutes?|mins?)\b",part,re.I):
            continue
        if part.strip():
            details.append(part.strip())
    return Prompt(text=(f"Write one standalone {level} JavaScript algorithm task for {role}. "
                        f"Topic context: {'; '.join(details)[:600]}. Original task: {original[:200]}. "
                        f"Avoid repeating: {str(previous[-2:])[:180]}. Return only this task.")[:1500])


def single_task(text):
    return not re.search(
        r"\b(?:interview (?:draft|plan|outline|schedule|structure)|mcqs?|multiple[- ]choice|"
        r"(?:verbal|spoken) questions?|follow[-‑ ]?ups?|answer key|correct answer|"
        r"reference solution)\b|\bfunction\s+solve\s*\([^)]*\)\s*\{|\bsolution\s*:",
        text, re.I)


def create_code(prompt: Prompt):
    feedback=""
    for attempt in range(2):
        task=model("coding",dict(request=prompt.text,feedback=feedback),Created)
        if not single_task(task.text):
            feedback="Return one standalone coding problem. Exclude other sections, instructions and answers."
            continue
        if len(task.tests)<5:
            feedback="Include at least five unique cases."
            continue
        try:
            try:
                check(task,task.solution)
            except HTTPException as failure:
                if failure.status_code!=422 or "did not run" not in failure.detail:
                    raise
                verify_code(task)
            return dict(text=task.text,tests=task.model_dump()["tests"],verified=True)
        except HTTPException as err:
            if err.status_code!=422: raise
            feedback=err.detail
    raise HTTPException(422,feedback)


class Solution(BaseModel):
    solution: str = Field(min_length=10,max_length=10000)


def verify_code(task: Task):
    validate_cases(task)
    # Do not show expected outputs to the independent solver.
    sol=model("reference",dict(task=task.text,inputs=[x.input for x in task.tests[:2]]),Solution)
    return check(task,sol.solution)


def followup(data: Answer):
    if len(data.previous)>=3:
        raise HTTPException(422,"Follow-up limit reached. Continue to the next question.")
    prior=[data.question,*data.previous]
    if provider()!="Manual":
        try:
            result=model("probe",data.model_dump(),Response)
        except HTTPException:
            result=None
        if result and not similar(result.question,prior) and not re.search(r"\b(caste|religion|marital|pregnan\w*|disability|age|political|family)\b",result.question,re.I):
            return dict(**result.model_dump(),source="AI")
    choices=[s for s in data.suggestions if len(s)<450 and not re.search(r"\b(caste|religion|pregnan\w*|marital|age|political|family)\b",s,re.I)]+[
        "What evidence would you use to check that your approach worked?",
        "What could cause that approach to fail in practice?",
        "Which alternative did you consider, and why did you rule it out?"]
    for q in choices:
        if not similar(q,prior):
            return dict(question=q,focus="Reasoning",source="Saved follow-up" if q in data.suggestions else "Manual")
    raise HTTPException(422,"Continue to the next question.")


def install(app):
    app.post("/api/followup")(followup)
    app.post("/api/verify-code")(verify_code)
    app.post("/api/create-code")(create_code)

    @app.get("/pdfjs/{name}")
    def library(name:str):
        if name not in ("pdf.mjs","pdf.worker.mjs") or not (PDFJS/name).is_file():
            raise HTTPException(404,"PDF reader missing. Paste the job description.")
        return FileResponse(PDFJS/name,media_type="text/javascript")
