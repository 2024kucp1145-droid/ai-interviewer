import pytest
from app import Question
from engine import brief, formats
from engine.turn import Turn, handle_message, write
from planner import extract

MERN = ("Create a 30-minute interview for a MERN Stack Developer with 2 years of experience. "
        "Focus on React, JavaScript and MongoDB. Include one coding problem, five MCQs and "
        "two verbal questions. Ask follow-up questions based on candidate responses.")

@pytest.fixture(autouse=True)
def offline(monkeypatch):
    monkeypatch.setattr("engine.turn.provider", lambda:"Manual")

@pytest.mark.parametrize("text,mode",[
    ("Explain React useEffect","voice"),("Choose the correct SQL command","mcq"),
    ("Perform EDA on a dataset","notebook"),("Reverse a linked list","code"),
    ("Write a query to find second highest salary","sql"),("Build a responsive navbar","frontend"),
    ("Design a URL shortener","whiteboard"),("Find bugs in this repository","repo"),
    ("Check whether the candidate can handle missing values in a dataset using Pandas.","notebook")])
def test_router(text,mode):
    assert brief.intent(text)==mode

def test_mixed_interview():
    x=extract(MERN,"role")
    assert (x["role"],x["count"],x["minutes"])==("MERN Stack Developer",8,30)
    result=handle_message(Turn(role=x["role"],count=8,budget=30,message="Create a new interview for MERN. Brief: "+MERN))
    draft=result["draft"]
    assert draft["adaptive"]
    assert [q["mode"] for q in draft["items"]]==["code"]+["mcq"]*5+["voice"]*2
    assert sum(q["minutes"] for q in draft["items"])==30
    for row in draft["items"]:
        q=Question.model_validate(row)
        formats.validate(q)
        assert not set(formats.candidate(q)) & {"correct","expectedAnswer","tests","expectedPoints","rubric"}

@pytest.mark.parametrize("text,count,minutes",[
    ("Backend Engineer 2 years experience 4 questions in forty five minutes",4,45),
    ("5 nahi 3 questions in half an hour",3,30),
    ("3 coding and 2 spoken in 1 hour 30 minutes",5,90)])
def test_constraints(text,count,minutes):
    result=extract(text,"count")
    assert (result["count"],result["minutes"])==(count,minutes)

def test_no_partial_edits_or_unsafe_operations():
    t=Turn(role="Developer",count=2,budget=10,items=[
        dict(id="a",text="Explain caching",kind="voice",minutes=5),
        dict(id="b",text="Explain locking",kind="voice",minutes=5,locked=True)
    ],message="pehla question easy karo aur doosre ko 7 minute do")
    with pytest.raises(ValueError,match="Unlock"):
        handle_message(t)
    assert "difficulty" not in t.items[0].model_dump()
    for msg in ["do not delete Q1","Q1 delete mat karo","how should I change Q2?","Q2 ko SQL karo aur blah","remove it"]:
        assert "draft" not in handle_message(t.model_copy(update={"message":msg}))
    change=handle_message(t.model_copy(update={"message":"Change question 1 to SQL"}))
    assert change["confirm"]
    assert change["draft"]["items"][0]["mode"]=="sql"
    assert change["draft"]["items"][1]["id"]=="b"

def test_feedback_retrieval():
    t=Turn(role="React developer", message="Add a question",ratings={"a":"off_topic"},
           items=[dict(id="a",text="Describe your sales pitch",kind="voice",minutes=3)])
    def fake(prompt,data,*args,**kwargs):
        if "referenceExamples" in data:
            assert data["recruiterFeedback"][0]["rating"]=="off_topic"
            assert "React" in str(data["referenceExamples"]) or "effect" in str(data["referenceExamples"])
            return {"questions":[dict(text="Why can a hook dependency be stale?",expectedPoints=["closure","dependencies"],followUps=["What would you test?"])]}
        return {"reviews":[{"index":0,"pass":True,"reasons":[],"fix":""}]}
    assert len(write(t,t.message,1,[],fake))==1

def test_conflict_and_sql():
    result=handle_message(Turn(message="Create a new interview for QA. Brief: 10 coding questions in 2 minutes",role="QA",count=10,budget=2))
    assert "draft" not in result and "minutes" in result["reply"]
    q=handle_message(Turn(message="Write a query to find second highest salary"))["draft"]["items"][0]
    assert "62000" in str(formats.query(formats.Query(tables=q["tables"],sql=q["expectedAnswer"])))
    with pytest.raises(ValueError,match="excluded"):
        brief.validate_modes(["code"],"no coding")

def test_generated_sql_reference_is_actually_checked():
    def mock(*args,**kwargs):
        return dict(text="Find the highest sale in data.",criteria=["amount","max"],
                    answer="SELECT max(amount) FROM data",csv="amount,country\n10,IN\n2,UK\n3,US")
    task=brief.generated_exercise("sql",Turn(message="Write SQL"),[],mock,"medium")
    assert task["tables"]["data"][0]["amount"]==10
    from fastapi import HTTPException
    with pytest.raises(HTTPException):
        brief.generated_exercise("sql",Turn(message="Write SQL"),[],lambda *a,**kw:{**mock(),"answer":"SELECT sum(price) FROM data"},"medium")

def test_retrieval_synonyms_and_no_irrelevant_matches():
    assert "payment" in brief.retrieve("retry timeout backend")[0][1]
    assert any("join" in row[1] for row in brief.retrieve("postgresql"))
    assert not brief.retrieve("culinary pastry")

def test_direct_prompt_and_followup_setting():
    plan=handle_message(Turn(message=MERN))["draft"]
    assert plan["count"]==8 and plan["budget"]==30 and plan.pop("adaptive")
    changed=handle_message(Turn(message="disable follow-ups",**plan))
    assert changed["draft"]["adaptive"] is False
    assert changed["draft"]["items"]==plan["items"]

def test_mixed_sections_single_generation_and_review():
    from engine.turn import assemble
    calls=[]
    def model(prompt,data,schema,*args,**kwargs):
        calls.append(schema["title"])
        if schema["title"]=="Critique":
            return {"reviews":[{"index":i,"pass":True,"fix":"","reasons":[]} for i in range(3)]}
        return {"mcqs":[dict(text="Which method maps each element?",options=["map","pop","join"],
                             correct=0,explanation="map transforms elements.")],
                "spoken":[dict(text=text,expectedPoints=["example","tradeoffs"],followUps=["Why?"])
                          for text in ("How does reconciliation work?","What causes a stale closure?")]}
    rows=assemble(Turn(message=MERN,role="MERN"),["voice","mcq","voice"],[],model,["medium"]*3)
    assert calls==["MixedBatch","Critique"]
    assert [row["mode"] for row in rows]==["voice","mcq","voice"]
    assert rows[1]["correct"]==[0]
