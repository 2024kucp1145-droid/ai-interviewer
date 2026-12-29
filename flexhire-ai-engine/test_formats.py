from fastapi.testclient import TestClient
from app import app
from engine import formats
import pytest

client=TestClient(app)

def post(path,**data):
    return client.post('/api/'+path,json=data)

def question(mode,**kw):
    return dict(id=mode,mode=mode,kind='code' if mode in formats.CODE else 'repo' if mode=='repo' else 'voice',
                minutes=4,difficulty='medium',text="Task on "+mode,expectedAnswer="PRIVATE",**kw)

def publish(*items):
    return post('approve',role="Backend",count=len(items),items=items)

def test_full_flow():
    code=dict(language="javascript",starter="function solve(x){return x-1}",tests=[dict(input="2",expected="3")])
    rows=[question("multi",options=["A","B","C"],correct=[0,2]),question("mcq",options=["Y","N"],correct=[1],penalty=2),
          question("sql",tables={"orders":[{"n":4}]}),question("debug",**code),question("code",**code),
          question("hybrid",**code),question("repo",repo="https://github.com/a/b/blob/"+"a"*40+"/x.js"),question("written"),question("voice")]
    plan=publish(*rows).json()
    assert sum(q["timeBudgetSeconds"] for q in plan["items"])+plan["timing"]["closing"]==240*len(rows)
    assert all(236<=q["timeBudgetSeconds"]<=237 and q["skillId"] and q["expectedOutput"] for q in plan["items"])
    frame=post("candidate/start",room=plan["candidateRoom"]).json()
    session=frame["session"]
    assert "question" not in frame
    for mode in ["multi","mcq","sql","debug","code","hybrid","voice","repo","written","voice"]:
        args=dict(session=session,turn=frame["turn"])
        assert post("candidate/answer",**args,answer="x").status_code==409
        q=post("candidate/ready",**args).json()["question"]
        assert q["mode"]==mode and "correct" not in q and "PRIVATE" not in str(q)
        data=dict(answer="my explanation")
        if mode in formats.CHOICE:
            data=dict(selected=[2,0] if mode=="multi" else [0])
        elif mode=="sql":
            data=dict(answer="SELECT SUM(n) FROM orders")
            assert post("candidate/practice",**args,code=data["answer"]).json()["rows"]==[[4]]
        elif mode in formats.CODE:
            data=dict(answer="function solve(x){return x+1}")
            assert post("candidate/practice",**args,code=data["answer"]).json()["passed"]==1
        frame=post("candidate/answer",**args,**data).json()
    assert frame["done"] and "responses" not in frame
    access=dict(room=plan["candidateRoom"],key=plan["reportKey"])
    report=post("resume/reports",**access).json()[0]
    assert len(report["responses"])==9 and "Explanation:" in report["responses"][5]["answer"]
    assert post("resume/grade",**access,attemptId=frame["attemptId"],outcomes={q["id"]:"correct" for q in rows[2:]}).json()["score"]==78


@pytest.mark.parametrize("q",[question("mcq",options=["a","A"],correct=[0]),question("multi",options=["a","b"],correct=[0]),question("voice",modeConfidence="low"),question("sql")])
def test_invalid(q):
    assert publish(q).status_code==422


def test_sample_sql():
    for sql in ["DELETE FROM orders","SELECT * FROM orders; SELECT 2","SELECT * FROM sqlite_master"]:
        assert post("formats/sql",sql=sql,tables={"orders":[{"id":1}]}).status_code==422


def test_choice_suggestions(monkeypatch):
    monkeypatch.setattr(formats,"provider",lambda:"test")
    monkeypatch.setattr(formats,"generate",lambda *args:dict(options=["A","B","C","D"],correct=[1,2]))
    req=dict(role="QA",text="Select two",difficulty="easy")
    assert post("formats/choices",mode="multi",**req).status_code==200
    assert post("formats/choices",mode="mcq",**req).status_code==422
