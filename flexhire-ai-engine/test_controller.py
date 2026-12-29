from fastapi.testclient import TestClient
import os
import threading
import pytest
from app import app, Question
from engine import resume, controller, journal
from collections import OrderedDict

client=TestClient(app)

def launch(ai=False):
    items=[dict(id=str(i),text=t,kind='voice',difficulty='medium',minutes=3) for i,t in enumerate(['Explain your indexing work','How did you measure database performance?'])]
    plan=client.post('/api/approve',json=dict(items=items,count=2,role='Backend',adaptive=True)).json()
    sid=client.post('/api/candidate/start',json=dict(room=plan['candidateRoom'],useAI=ai)).json()['session']
    def send(action,turn=0,**kwargs):
        return client.post('/api/candidate/'+action,json=dict(session=sid,turn=turn,**kwargs))
    def reports():
        return client.post('/api/resume/reports',json=dict(room=plan['candidateRoom'],key=plan['reportKey'])).json()
    return send,reports,sid

def test_replay():
    send,reports,sid=launch()
    assert send("ready").json()["state"]=="LISTEN"
    send("ready")
    one=send('answer',eventId="abc",answer='one')
    assert send('answer',eventId="abc",answer='one').json()==one.json()
    assert send('answer',eventId="abc",answer='two').status_code==409
    assert send('answer',answer='late').status_code==409
    assert send('ready',1).json()['turn']==1
    done=send('answer',1,eventId="two",answer="ok").json()
    assert done["state"]=="FINISH" and send('answer',1,eventId="two",answer="ok").json()==done
    assert len(reports())==1
    assert [x["state"] for x in reports()[0]["decisions"]]==["PLAN","ASK","LISTEN","EVALUATE","PLAN","ASK","LISTEN","EVALUATE","FINISH"]

def test_concurrent(monkeypatch):
    monkeypatch.setattr(resume,"provider",lambda:"Mock")
    entered,release=threading.Event(),threading.Event()
    def model(name,payload,schema):
        entered.set()
        release.wait(5)
        return controller.Assessment(findings=[],questionId=payload["questionId"],evidenceId=payload["evidenceId"],outcome="strong",detail="SQL index",angle="verification",prior="")
    monkeypatch.setattr(resume,"model",model)
    send,reports,_=launch(True)
    send("ready")
    ans=dict(answer='I added a SQL index for lookup speed',eventId='one')
    t=threading.Thread(target=lambda:send("answer",**ans))
    t.start()
    assert entered.wait(3)
    try:assert send('answer',**ans).status_code==409
    finally:release.set();t.join()
    assert send('answer',**ans).json()["state"]=="FOLLOW_UP"
    q=send('ready',1).json()["question"]
    assert q["phase"]=="probe" and "SQL index" in q["text"]
    send('answer',1,answer="checked the query plan")
    send("ready",2)
    send("answer",2,answer="")
    rows=reports()[0]["responses"]
    assert len(rows)==2 and "checked the query plan" in rows[0]["answer"]

def test_conflict(monkeypatch):
    monkeypatch.setattr(resume,"provider",lambda:"Mock")
    def model(name,payload,schema):
        if not payload['previous']:return None
        return schema(findings=[],questionId=payload["questionId"],evidenceId=payload["evidenceId"],outcome="conflict",prior="never used SQL",detail="SQL every day",angle="none")
    monkeypatch.setattr(resume,"model",model)
    send,reports,_=launch(True)
    send("ready")
    send('answer',answer='I have never used SQL in this project')
    send('ready',1)
    send('answer',1,answer='I used SQL every day in this project')
    assert 'different situations' in send('ready',2).json()['question']['text']

    send("answer",2,answer="I meant two different project settings")
    doubt,=reports()[0]["memory"]["doubts"]
    assert (doubt["prior"],doubt["ref"],doubt["responses"])==("T1","T2",["T3"])

@pytest.mark.skipif(os.name!='nt',reason="Windows encrypted recovery")
def test_restore(tmp_path,monkeypatch):
    monkeypatch.setattr(journal,'path',None)
    monkeypatch.setattr(resume,'rooms',OrderedDict())
    monkeypatch.setattr(resume,'attempts',OrderedDict())
    db=tmp_path/'clock.db'
    journal.boot(resume.rooms,resume.attempts,Question,db)
    send,reports,sid=launch()
    send('ready')
    send('checkpoint',revision=1,answer='private synthetic checkpoint')
    def restart():
        resume.rooms.clear();resume.attempts.clear()
        journal.boot(resume.rooms,resume.attempts,Question,db)
    restart()
    assert send('ready').json()['draft']['answer']=='private synthetic checkpoint'
    send('answer',answer='first',eventId='evt')
    restart()
    assert send('answer',answer='first',eventId='evt').json()['turn']==1
    send('ready',1)
    send('answer',1,answer='second')
    restart()
    assert len(reports())==1 and send('recover').json()['done']
    assert b'private synthetic checkpoint' not in db.read_bytes()
