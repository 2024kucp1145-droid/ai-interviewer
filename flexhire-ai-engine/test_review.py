from fastapi.testclient import TestClient
from app import app
from engine import resume, review

client=TestClient(app)

def publish(**kw):
    q=dict(id="1",kind="voice",text="Explain SQL joins.",difficulty="easy",minutes=5,marks=8,penalty=2,expectedAnswer="private answer")
    q.update(kw)
    return client.post("/api/approve",json=dict(role="Backend",count=2,shuffle=True,items=[q,{**q,"id":"2","text":"Explain transactions."}]))

def test_validations():
    for bad in [dict(text="Explain transactions?"),dict(minutes=0),dict(difficulty="advanced"),dict(penalty=9),dict(penalty=-1)]:
        assert publish(**bad).status_code==422


def test_shuffle_slots(monkeypatch):
    rows=[dict(id=i,difficulty=l,locked=i==2) for i,l in enumerate(["easy","hard","easy","easy","hard"])]
    monkeypatch.setattr(resume.secrets.SystemRandom,"shuffle",lambda self,x:x.reverse())
    assert [q["id"] for q in resume.ordered(dict(items=rows,shuffle=True))]==[3,4,2,0,1]
    assert [q["id"] for q in rows]==list(range(5))


def test_scoring_and_privacy():
    p=publish().json()
    room=p["candidateRoom"]
    r=client.post("/api/candidate/start",json=dict(room=room)).json()
    assert "private answer" not in str(r)
    for i,a in enumerate(["wrong",""]):
        current=client.post("/api/candidate/ready",json=dict(session=r["session"],turn=i)).json()
        if i==0:r.update(current)
        result=client.post("/api/candidate/answer",json=dict(session=r["session"],turn=i,answer=a)).json()
    data=dict(room=room,key="bad",attemptId=result["attemptId"],outcomes={r["question"]["id"]:"incorrect"})
    grade="/api/resume/grade"
    assert client.post(grade,json=data).status_code==403
    data["key"]=p["reportKey"]
    assert client.post(grade,json=data).json()["score"]==-2
    data["outcomes"]={}
    assert client.post(grade,json=data).status_code==422


def test_model_proposal(monkeypatch):
    monkeypatch.setattr(review,"provider",lambda:"Test")
    monkeypatch.setattr(review,"generate",lambda *args:dict(text="How would you measure index impact?",answer="Compare execution plans.",criteria=["baseline","measurement"]))
    req=dict(role="Backend",kind="voice",difficulty="hard",minutes=6,text="Explain index costs.",action="answer")
    assert client.post("/api/proposal",json=req).json()["text"]==req["text"]
    req.update(action="regenerate",previous=["How would you measure index impact?"])
    assert client.post("/api/proposal",json=req).status_code==422
