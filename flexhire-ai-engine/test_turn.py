import pytest
from engine.turn import Turn, handle_message

def fake(*responses):
    stream=iter(responses)
    return lambda *a,**kw: next(stream)

def draft(message="change"):
    return Turn(message=message,role="React",count=3,items=[
        dict(id=str(i),kind="voice",minutes=5,text="Question "+str(i)) for i in range(3)])

def test_create_and_quality():
    model=fake({"operations":[dict(op="create",text="React intern",count=1,minutes=20)]},
        {"questions":[dict(text="How do keys affect list rendering?",expectedPoints=["identity","stable keys"],followUps=["Why avoid indexes?"])]},
        {"reviews":[{"index":0,"pass":True,"reasons":[],"fix":""}]})
    out=handle_message(Turn(message="React intern 20 min"),model)
    assert out["draft"]["items"][0]["minutes"]==20

def test_protect():
    t=draft()
    result=handle_message(t,fake(dict(operations=[dict(op="delete",ids=["0","1"])])))
    assert result["confirm"] and len(t.items)==3
    assert len(result["draft"]["items"])==1
    with pytest.raises(ValueError):
        handle_message(t,fake(dict(operations=[dict(op="delete",ids=["8"])])))
    assert "draft" not in handle_message(t,fake(dict(directAnswer="FlexHire AI")))

def test_no_publish():
    with pytest.raises(ValueError):
        handle_message(draft(),fake(*[dict(operations=[dict(op="publish")])]*2))

def test_order_and_context():
    result=handle_message(draft(),fake(dict(operations=[dict(op="reorder",ids=["2","0","1"]),
        dict(op="time",ids=["2"],minutes=8)])))
    assert result["draft"]["items"][0]["minutes"]==8
    assert result["draft"]["last"]=="2"

def test_repair():
    assert handle_message(draft(),fake({"bad":True},{"clarification":"Which?"}))["reply"]=="Which?"

def test_offline_without_saved_questions(monkeypatch):
    monkeypatch.setattr("engine.turn.provider",lambda:"Manual")
    with pytest.raises(ValueError, match="Add questions manually"):
        handle_message(Turn(message="React intern 20 min"))
    assert "last" in handle_message(Turn(message="Q3",role="QA",items=draft().items))
