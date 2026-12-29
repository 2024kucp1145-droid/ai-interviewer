from fastapi.testclient import TestClient
import pytest
from app import app
from engine import jd

client=TestClient(app)
PAGES=["Frontend Developer\nResponsibilities: Build accessible dashboards.\nRequired skills: React, TypeScript", "Preferred: SQL"]

def sample():
    r=client.post("/api/jd/analyze",json=dict(pages=PAGES))
    assert r.status_code==200
    return r.json()

@pytest.mark.parametrize("text",["", "Invoice\nJob title: Engineer\nBuild React dashboards for customers", "Resume\nSoftware Engineer\nExperience with Java and SQL", "Product Manager\nResponsibilities: Work effectively and enthusiastically", "This is a long unrelated paragraph about a restaurant menu and dinner options"])
def test_invalid(text):
    assert client.post("/api/jd/analyze",json=dict(pages=[text])).status_code==422

def test_extract():
    j=sample()
    assert j["role"]=="Frontend Developer"
    assert [(s["name"],s["page"],s["required"]) for s in j["skills"]]==[("React",1,True),("TypeScript",1,True),("SQL",2,False)]

def test_skill_coverage():
    j=sample()
    assert client.post("/api/jd/questions",json=dict(jd=j,count=1)).status_code==422
    rows=client.post("/api/jd/questions",json=dict(jd=j,count=3)).json()
    assert len({q["skillId"] for q in rows})==3
    assert all(q["expectedPoints"] and q["rubric"] and q["followUps"] for q in rows)
    for q in rows:q.update(minutes=5)
    p=dict(jd=j,role=j["role"],count=3,items=rows)
    data=client.post("/api/approve",json=p)
    assert data.status_code==200
    assert data.json()["jd"]["skills"][2]["page"]==2
    assert data.json()["items"][1]["skillId"]==rows[1]["skillId"]
    rows[0]["text"]="What is your favourite colour?"
    assert client.post("/api/approve",json=p).status_code==422
    p.update(items=rows[1:],count=2)
    assert "React" in client.post("/api/approve",json=p).json()["detail"]

def test_invalid_map():
    j=sample()
    q={"text":"How would you test React hooks?"}
    for questions in [[q,q],[{"text":"Explain gravity"}],[{"text":q["text"],"skillId":"s2"}]]:
        assert client.post("/api/jd/map",json=dict(jd=j,questions=questions)).status_code==422

def test_unrelated_ai_does_not_enter_draft(monkeypatch):
    from engine.turn import Content
    monkeypatch.setattr(jd,"provider",lambda:"AI")
    monkeypatch.setattr(jd,"write",lambda *a:[Content(text="Explain underwater photography",expectedPoints=["a","b"],followUps=["why?"])])
    result=jd.build(jd.Request(jd=sample(),ai=True,count=2))
    assert all(q["source"]=="JD skills" for q in result)
