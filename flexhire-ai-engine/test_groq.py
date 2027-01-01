import httpx
import pytest
from engine import groq
from engine.turn import Turn, handle_message
from intelligence import provider

@pytest.fixture
def configured(monkeypatch):
    from collections import deque
    monkeypatch.setattr(groq,"usage",deque())
    monkeypatch.setattr(groq,"blocked_until",0)
    monkeypatch.delenv("STUDIO_OFFLINE",raising=False)
    monkeypatch.setenv("STUDIO_GROQ_KEY","gsk_"+"z"*30)
    assert provider()==groq.LABEL

def test_chat(configured,monkeypatch):
    def post(client,url,headers,json):
        assert url==groq.URL and groq.key() not in str(json)
        assert headers["Authorization"]=="Bearer "+groq.key()
        assert json["response_format"]["type"]=="json_schema"
        return httpx.Response(200,json={"choices":[{"message":{"content":'{"directAnswer":"FlexHire AI"}'}}]})
    monkeypatch.setattr(httpx.Client,"post",post)
    out=handle_message(Turn(message="Who are you?"))
    assert out["reply"]=="FlexHire AI" and "draft" not in out

@pytest.mark.parametrize("status",[401,429,503])
def test_error(configured,monkeypatch,status):
    calls=[]
    def post(client,url,headers,json):
        calls.append(url)
        return httpx.Response(status,text=groq.key())
    monkeypatch.setattr(httpx.Client,"post",post)
    monkeypatch.setattr(groq.time,"sleep",lambda _:None)
    with pytest.raises(ValueError) as e:
        handle_message(Turn(message="React intern"))
    assert groq.key() not in str(e.value)
    assert calls==[groq.URL]*(1 if status==401 else 3)

def test_retry_after(configured,monkeypatch):
    calls=[]
    def post(*args,**kw):
        calls.append(1)
        return httpx.Response(429, headers={"Retry-After":"19.5"})
    monkeypatch.setattr(httpx.Client,"post",post)
    with pytest.raises(ValueError,match="20 seconds"):
        handle_message(Turn(message="Who are you?"))
    assert len(calls)==1


@pytest.mark.parametrize("status",[429,503])
def test_live_assessment_never_blocks_on_retry(configured,monkeypatch,status):
    from engine import controller, resume
    calls=[]
    def post(client,*args,**kw):
        calls.append(client.timeout.read)
        return httpx.Response(status,headers={"Retry-After":"7"})
    monkeypatch.setattr(httpx.Client,"post",post)
    monkeypatch.setattr(groq.time,"sleep",lambda _:pytest.fail("Unexpected retry delay"))
    assert resume.model("assessment",{"answer":"Test answer"},controller.Assessment) is None
    assert calls==[6]

def test_broken_then_good(configured,monkeypatch):
    data=iter([{}, {"directAnswer":"Hello","clarification":None}])
    monkeypatch.setattr(groq,"request",lambda *args:next(data))
    assert handle_message(Turn(message="Hi"))["reply"]=="Hello"

def test_malformed(configured,monkeypatch):
    monkeypatch.setattr(groq,"request",lambda *args:{})
    with pytest.raises(ValueError,match="invalid format"):
        handle_message(Turn(message="Hi"))

def test_simple_edit_no_quota(configured,monkeypatch):
    monkeypatch.setattr(groq,"request",lambda *args:pytest.fail("No model required"))
    assert handle_message(Turn(message="undo"))["action"]=="undo"

def test_truncated(configured,monkeypatch):
    sizes=[]
    def post(client,url,headers,json):
        sizes.append(json["max_completion_tokens"])
        return httpx.Response(200,json={"choices":[{"finish_reason":"length"}]})
    monkeypatch.setattr(httpx.Client,"post",post)
    with pytest.raises(ValueError,match="cut the reply short"):
        handle_message(Turn(message="Hello"))
    assert len(sizes)==2 and sizes[1]>sizes[0]
