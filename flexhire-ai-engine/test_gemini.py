import httpx
import pytest
from engine import gemini, session
from engine.turn import Turn, handle_message
from test_turn import draft, fake
from fastapi import HTTPException

def test_retry_without_exposing_material(monkeypatch):
    monkeypatch.setenv("STUDIO_GROQ_KEY","disabled")
    monkeypatch.setenv("STUDIO_GEMINI_KEY","AQ."+"z"*35)
    monkeypatch.delenv("STUDIO_OFFLINE",raising=False)
    monkeypatch.setattr(gemini.time,"sleep",lambda n:None)
    requests=[]
    def post(client,url,headers,json):
        requests.append(url)
        assert headers["x-goog-api-key"]==gemini.key()
        assert gemini.key() not in url
        assert "responseJsonSchema" in json["generationConfig"]
        return httpx.Response(429)
    monkeypatch.setattr(httpx.Client,"post",post)
    original=draft()
    with pytest.raises(ValueError, match="quota"):
        handle_message(original)
    assert len(requests)==3 and original==draft()

def test_turn_dedup(monkeypatch):
    calls=[]
    monkeypatch.setattr(session,"handle_message",lambda t:calls.append(t) or {"reply":"test"})
    s=session.Session()
    assert s.run(draft(),"msg")==s.run(draft(),"msg")
    assert len(calls)==1
    with pytest.raises(HTTPException):
        s.run(draft("different"),"msg")

def test_context():
    t=draft()
    t.pending="Which role?"
    t.preferences="no DSA"
    def model(prompt,data,*args,**kwargs):
        assert data["PENDING"]==t.pending and data["PREFERENCES"]=="no DSA"
        return dict(directAnswer="Here's an idea",rememberIds=["1"])
    assert handle_message(t,model)["last"]=="1"

def test_locked_bulk():
    t=draft()
    t.items[1].locked=True
    out=handle_message(t,fake({"operations":[dict(op="delete",ids=["0","1","2"])]}))
    assert out["confirm"] and out["draft"]["items"][0]["id"]=="1"

def test_mixed():
    out=handle_message(Turn(message="React 1 theory and 1 coding"),fake(
        {"operations":[dict(op="create",count=2,codingCount=1,text="React",minutes=20)]},
        {"questions":[dict(text="How does React preserve state?",expectedPoints=["keys","tree"],followUps=["What causes resets?"])]},
        {"reviews":[{"index":0,"pass":True,"reasons":[],"fix":""}]}))
    items=out["draft"]["items"]
    assert items[1]["kind"]=="code" and items[1]["tests"]
    assert sum(i["minutes"] for i in items)==20

def test_reject_invented_id():
    with pytest.raises(ValueError):
        handle_message(draft(),fake({"operations":[{"op":"lock","ids":["missing"]}]}))
