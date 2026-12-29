import pytest
from fastapi.testclient import TestClient
from app import app
from planner import extract
import intelligence
from types import SimpleNamespace

client=TestClient(app)

@pytest.mark.parametrize('phrase,count', [('paanch sawaal',5),('do',2),('two questions',2),('mujhe teen sawal chahiye',3),('5',5),('twenty five',25),('सात सवाल',7)])
def test_count(phrase,count):
    assert extract(phrase,'count')['count']==count

def test_plan():
    assert extract('Frontend Developer 5 basic questions in 20 minutes','role')['role']=='Frontend Developer'
    assert extract('I want to hire for the role of SDE','role')['role']=='SDE'
    details=extract('Backend Developer ke liye 5 questions 25 minutes','role')
    assert (details['role'],details['count'],details['minutes'],details['total'])==('Backend Developer',5,25,True)
    assert extract('one coding question 10 min','count')['kind']=='code'
    assert client.post('/api/approve',json={'role':'QA','count':1,'items':[]}).status_code==422
    item=dict(id='one',text='Test this',kind='voice',minutes=3)
    data=dict(role='QA',count=1,items=[item])
    assert client.post('/api/approve',json=data).status_code==422
    item['difficulty']='medium'
    assert client.post('/api/approve',json=data).json()['durationMinutes']==3
    item['kind']='code'
    assert client.post('/api/approve',json=data).status_code==422
    item['kind']='repo'
    assert client.post('/api/approve',json=data).status_code==422

def test_examples(monkeypatch):
    r=client.post('/api/generate',json={'role':'Dev','kind':'code','brief':'Two sum','count':1}).json()
    assert len(r[0]['tests'])==3
    assert client.post('/api/examples',json={'text':r[0]['text']}).json()['tests']==r[0]['tests']
    monkeypatch.setattr('app.questions',lambda *args:[f'Explain concept {i}' for i in range(5)])
    r=client.post('/api/generate',json={'role':'Dev','basic':True,'count':5}).json()
    assert len({row['text'] for row in r})==5

def test_judge():
    t=dict(tests=[dict(input='[1,2]',expected='3')],code='function solve(a){return a[0]+a[1]}')
    assert client.post('/api/run',json=t).json()[0]['ok']
    t['code']='function solve(a){return 7}'
    assert not client.post('/api/run',json=t).json()[0]['ok']
    t['tests'][0]['expected']='not JSON'
    assert client.post('/api/run',json=t).status_code==422

@pytest.mark.parametrize('url',['http://github.com/x/y','https://localhost/test/a','https://github.com/user/repo/tree/main','https://github.com/x/..'])
def test_public_only(url):
    assert client.post('/api/repository',json={'text':url}).status_code==422

def test_mock_repo(monkeypatch):
    import base64
    data=[dict(private=False,full_name='org/demo',language='Python'),
          dict(sha='a'*40,tree=[dict(type='blob',path='src/app.py',size=100,sha='b'*40)]),
          dict(content=base64.b64encode(b'def validate_request(payload): pass').decode())]
    from contextlib import contextmanager
    import json
    @contextmanager
    def fake(*args,**kw):
        yield SimpleNamespace(status_code=200,iter_bytes=lambda size:[json.dumps(data.pop(0)).encode()])
    monkeypatch.setattr(intelligence.httpx,'stream',fake)
    monkeypatch.setattr(intelligence,'generate',lambda *args:None)
    row=client.post('/api/repository',json={'text':'https://github.com/org/demo'}).json()
    assert 'validate_request' in row['text'] and '/blob/' in row['url']

def test_origin():
    assert client.post('/api/parse',headers={'Origin':'https://example.org'},json={'text':'hello'}).status_code==403
