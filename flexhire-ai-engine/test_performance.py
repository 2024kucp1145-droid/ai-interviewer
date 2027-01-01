import hashlib
import pytest
from engine import performance, resume
from test_controller import launch
from test_formats import post, question, publish


def test_criteria_respect_question_and_explicit_requirements():
    from app import Question
    q=Question(id="q",text="What does HTTP 404 mean?",kind="voice",minutes=2,difficulty="easy")
    rubric=performance.criteria(q)
    assert "trade-off" not in rubric["Correctness"] and "Only when requested" in rubric["Trade-offs"]
    q.expectedPoints=["Compare both possible deployment choices"]
    assert q.expectedPoints[0] in performance.criteria(q)["Correctness"]


def simulate(monkeypatch, mode):
    calls=[]
    def model(name,p,schema):
        calls.append(p)
        if mode=="timeout":raise TimeoutError()
        bad=mode=="wrong" or (mode=="retry" and len(calls)==1)
        return schema(questionId="bogus" if bad else p["questionId"], evidenceId=p["evidenceId"],
                      findings=[dict(axis="Reasoning",rating="Met",quote="I invented a fake supporting statement")],
                      detail="invented" if mode=="fake" else "SQL index",angle="none",outcome="partial",prior="")
    monkeypatch.setattr(resume,"provider",lambda:"Mock")
    monkeypatch.setattr(resume,"model",model)
    return calls


@pytest.mark.parametrize("mode,count",[("wrong",2),("fake",1),("timeout",1),("retry",2)])
def test_grounding(monkeypatch,mode,count):
    calls=simulate(monkeypatch,mode)
    send,reports,_=launch(True)
    send("ready")
    result=send("answer",answer="I added a SQL index on orders").json()
    assert len(calls)==count and calls[0]["secondsRemaining"]>0
    assert (result["state"]=="FOLLOW_UP")== (mode=="retry")
    if mode=="retry":
        send("ready",1)
        send("answer",1,answer="I checked the query plan.")
    i=result["turn"]+int(mode=="retry")
    send("ready",i)
    send("answer",i,answer="")
    assert "invented" not in str(reports())


def attempt(q,answers):
    plan=publish(q).json()
    room=plan["candidateRoom"]
    session=post("candidate/start",room=room).json()["session"]
    for turn,data in enumerate(answers):
        args=dict(session=session,turn=turn)
        ready=post("candidate/ready",**args).json()
        if turn:assert "Case 1" in ready["question"]["text"]
        receipt=post("candidate/answer",**args,**data).json()
    assert receipt["done"] and "performance" not in receipt
    auth=dict(room=room,key=plan["reportKey"])
    report=post("resume/reports",**auth).json()[0]
    return dict(**auth,attemptId=report["attemptId"]),report


def test_revision():
    text="function solve(x){return x+1}"
    q=question("hybrid",language="javascript",starter="function solve(x){}",tests=[
        dict(input="1",expected="1"),dict(input="2",expected="3")])
    _,r=attempt(q,[dict(answer=text),dict(answer="All tests passed in my run")])
    code,explain=r["memory"]["turns"]
    assert code["code"]["sha256"]==hashlib.sha256(text.encode()).hexdigest()
    assert explain["codeRef"]==code["ref"] and code["code"]["failed"]==[1]
    assert "failed" in code["code"]["claim"]
    assert r["performance"]["improvements"]==["Q1.1"]


@pytest.mark.parametrize("text",["","skip","a broken transcript"])
def test_missing(text):
    access,r=attempt(question("voice"),[dict(answer=text,incomplete=bool(text and text!="skip"))])
    assert all(x["rating"]=="Insufficient evidence" for x in r["performance"]["criteria"])
    assert post("resume/grade",**access,outcomes={}).json()["score"] is None
    assert post("resume/correct",**access,version=0,criterionId="Q1.1",evidenceId="T1",
                reason="unverified",rating="Met").status_code==422


def test_review():
    access,r=attempt(question("written"),[dict(answer="I compared read latency before and after.")])
    req=dict(**access,version=0,criterionId="Q1.1",reason="Checks read latency",rating="Met")
    assert post("resume/correct",**req,evidenceId="T9").status_code==422
    assert post("resume/correct",**{**req,"key":"other"},evidenceId="T1").status_code==403
    saved=post("resume/correct",**req,evidenceId="T1").json()
    assert saved["strengths"]==["Q1.1"] and saved["history"][0]["before"]=="Review"
    assert post("resume/correct",**req,evidenceId="T1").status_code==409
    assert post("resume/grade",**access,outcomes={"written":"correct"}).is_success
    assert post("resume/grade",**access,outcomes={"written":"incorrect"}).status_code==422
    assert post("resume/grade",**access,outcomes={"written":"incorrect"},reason="Missing comparison").json()["history"]


def test_rank():
    rows=[dict(role="Dev",difficulty="medium",text=text,id=str(i))
          for i,text in enumerate(["html layout","threads","queues","Redis eviction"])]
    rows+=[dict(role="HR",difficulty="medium",text="cache",id="x"),
           dict(role="Dev",difficulty="hard",text="cache",id="y")]
    args=rows,"dev","medium","cache"
    assert "3" not in performance.related(*args,rank=False)
    assert performance.related(*args)[0]=="3"
    assert set(performance.related(*args))<=set("0123")

def test_local_priority(monkeypatch):
    import intelligence
    monkeypatch.setenv("STUDIO_LOCAL_ONLY","1")
    monkeypatch.setenv("OLLAMA_MODEL","qwen-test")
    def forbidden():
        raise AssertionError("External provider selected")
    monkeypatch.setattr(intelligence.groq,"key",forbidden)
    monkeypatch.setattr(intelligence.gemini,"key",forbidden)
    def fake(url,**kwargs):
        assert url.startswith("http://127.0.0.1:11434/")
        assert kwargs["json"]["options"]["num_thread"]==1
        raise TimeoutError()
    monkeypatch.setattr(intelligence.httpx,"post",fake)
    assert intelligence.provider()=="Ollama"
    assert intelligence.generate("test",{}, {}) is None


def test_unsupported_claim():
    from engine.controller import Finding
    text="I deployed the app yesterday"
    f=Finding(axis="Trade-offs",rating="Met",quote=text)
    assert not performance.grounded([f],text,resume.UNSAFE)


def test_adaptive_limit(monkeypatch):
    calls=simulate(monkeypatch,"valid")
    send,reports,sid=launch(True)
    resume.attempts[sid]["topicLimit"]=1
    send("ready")
    send("answer",answer="I created a SQL index on orders")
    send("ready",1)
    send("answer",1,answer="I checked the new plan.")
    send("ready",2)
    send("answer",2,answer="The SQL index helped us measure performance")
    assert len(calls)==3 and sum("followUp" in p for p in calls)==1
    assert reports()[0]["responses"][-1]["route"] in ("Topic depth limit","Claim already probed")


def test_incomplete_no_model(monkeypatch):
    calls=simulate(monkeypatch,"valid")
    send,reports,_=launch(True)
    send("ready")
    send("checkpoint",revision=1,answer="I built a SQL index",incomplete=True)
    assert send("ready").json()["draft"]["incomplete"]
    send("answer",answer="I built a SQL index",incomplete=True)
    send("ready",1)
    send("answer",1,answer="")
    assert not calls and reports()[0]["responses"][0]["insufficient"]


def test_related_requires_key():
    q=question("written")
    q["text"]="Describe cache expiry"
    b=question("voice")
    b["text"]="How would you invalidate Redis keys?"
    plan=publish(q,b).json()
    auth=dict(room=plan["candidateRoom"],questionId=q["id"])
    assert post("resume/related",**auth,key="wrong").status_code==403
    result=post("resume/related",**auth,key=plan["reportKey"]).json()
    assert result==[dict(id=b["id"],text=b["text"])]


def test_two_specific_probes_and_updated_evidence(monkeypatch):
    monkeypatch.setattr(resume,"provider",lambda:"Mock")
    calls=[]
    def model(name,p,schema):
        calls.append(p)
        follow="followUp" in p
        return schema(questionId=p["questionId"],evidenceId=p["evidenceId"],outcome="partial",
                      detail="SQL index" if "SQL index" in p["answer"] else "query latency",
                      prior="",angle="verification",findings=[
                      dict(axis="Correctness",rating="Met" if follow else "Partial",quote=p["answer"])])
    monkeypatch.setattr(resume,"model",model)
    send,reports,_=launch(True)
    send("ready")
    initial="I added a SQL index on 50000 orders for faster lookups."
    send("answer",answer=initial)
    first=send("ready",1).json()["question"]["text"]
    assert "SQL index" in first and "result" in first
    send("answer",1,answer="I checked the plan and confirmed an index scan.")
    assert calls[-1]["firstAnswer"]==initial
    send("ready",2)
    send("answer",2,answer="I tracked query latency for 100 searches at peak load.")
    second=send("ready",3).json()["question"]["text"]
    assert "query latency" in second and "result" not in second
    send("answer",3,answer="My second example covers the extra writes.",incomplete=True)
    assert len(calls)==3
    report=reports()[0]
    first_axis=report["performance"]["criteria"][0]
    assert first_axis["refs"]==["T1","T2"]
    assert "Partial" in first_axis["reason"] and "Met" in first_axis["reason"]
    assert len(report["responses"])==2
