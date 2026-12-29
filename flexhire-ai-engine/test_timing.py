import pytest
from fastapi.testclient import TestClient
from app import app
from engine import resume,timing

client=TestClient(app)

@pytest.fixture
def clock(monkeypatch):
    at=[100.]
    monkeypatch.setattr(timing,'now',lambda:at[0])
    yield lambda delta:at.__setitem__(0,at[0]+delta)
    with resume.guard:
        for token,a in list(resume.attempts.items()):
            if a['clock']['start'] is not None and a['clock']['start']<1000:
                resume.attempts.pop(token)

def run(mode='strict',grace=0,cv=False):
    rows=[dict(id=str(i),section=s,kind="voice",difficulty="medium",minutes=1,text=f"Question number {i}") for i,s in enumerate(["SQL","SQL","JS"])]
    plan=client.post("/api/approve",json=dict(role="Dev",count=3,items=rows,timing=dict(mode=mode,closing=0,grace=grace,resume=60),resume=dict(enabled=cv,skills=["SQL"]))).json()
    room=plan["candidateRoom"]
    start=client.post("/api/candidate/start",json=dict(room=room,pages=["Projects\nCreated SQL dashboards for tracking inventory counts across four warehouses."])).json()
    def post(action,turn=0,**kw):
        return client.post('/api/candidate/'+action,json=dict(session=start["session"],turn=turn,**kw))
    def reports():
        return client.post('/api/resume/reports',json=dict(room=room,key=plan["reportKey"])).json()
    return post,reports


@pytest.mark.parametrize('mode,seconds',[('strict',60),('flexible',100),('section',100)])
def test_policies(clock,mode,seconds):
    post,reports=run(mode)
    assert post('ready').json()['clock']['remaining']==(120 if mode=='section' else 60)
    clock(20)
    post('answer',answer='ok')
    assert post('ready',1).json()['clock']['remaining']==seconds
    clock(30)
    post('answer',1,answer='ok')
    assert post('ready',2).json()['clock']['remaining']==(130 if mode=='flexible' else 60)


def test_freeze(clock):
    post,reports=run()
    post('ready')
    clock(30)
    assert post('checkpoint',revision=1,answer='saved').status_code==200
    assert post('checkpoint',revision=1,answer='stale').status_code==409
    assert post('ready').json()['clock']['remaining']==30
    clock(30)
    assert post('answer',answer='too late').status_code==409
    assert post('recover').json()['turn']==1
    clock(120)
    resume.sweep()
    assert post('recover').json()['done']
    assert len(reports())==1
    r=reports()[0]
    assert r['responses'][0]['answer']=='saved' and r['timing']['timedOut']==3


def test_grace_cap(clock):
    post,_=run(grace=10)
    post('ready')
    clock(14)
    assert post('clock').json()['clock']['graceUsed']==6
    clock(17)
    assert post('clock').json()['clock']['graceUsed']==10
    clock(39)
    assert post('clock').json()['turn']==1


def test_ai_and_followup(clock,monkeypatch):
    post,_=run(cv=True)
    post('ready')
    calls=[]
    def model(*args):
        calls.append(1)
        clock(12)
        return 'why?', 'deeper'
    monkeypatch.setattr(resume,'decide',model)
    clock(5)
    post('answer',answer='answer')
    status=post('ready',1).json()['clock']
    assert status['remaining']==55 and status['aiSeconds']==12
    clock(42)
    post('answer',1,answer='second')
    assert len(calls)==1 and post('ready',2).json()['resume']==False


def test_hybrid_shared_time(clock):
    item=dict(id="a",kind="code",mode="hybrid",difficulty="medium",minutes=1,language="javascript",
              text="Implement a function and explain it.",starter="function solve(x) {}",
              tests=[dict(input="1",expected="1")])
    room=client.post("/api/approve",json=dict(role="Dev",count=1,items=[item],timing=dict(closing=0))).json()
    sid=client.post("/api/candidate/start",json=dict(room=room["candidateRoom"])).json()["session"]
    def send(endpoint,turn,**extra):
        return client.post("/api/candidate/"+endpoint,json=dict(session=sid,turn=turn,**extra)).json()
    send("ready",0)
    clock(20)
    send("answer",0,answer="function solve(x){return x}")
    assert send("ready",1)["clock"]["remaining"]==40
    clock(15)
    assert send("answer",1,answer="identity")["done"]
    rows=client.post("/api/resume/reports",json=dict(room=room["candidateRoom"],key=room["reportKey"])).json()
    assert rows[0]["responses"][0]["elapsed"]==35
