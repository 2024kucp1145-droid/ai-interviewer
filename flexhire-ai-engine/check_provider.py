"""Manual, synthetic smoke check. Uses only the configured Groq key."""
from engine import groq
from engine.turn import Turn, handle_message
from engine.gemini import metrics

def run():
    if not groq.key():
        raise SystemExit("Groq not configured")
    stats=dict(calls=0,retries=0,tokens=0)
    metrics.set(stats)
    try:
        reply=handle_message(Turn(message="Who are you?"))
        assert "draft" not in reply and "flexhire" in reply["reply"].lower()
        print("Identity OK",stats,flush=True)
        created=handle_message(Turn(message="Create exactly one React intern question on React state, 5 minutes."))
        assert len(created.get("draft",{}).get("items",[]))==1, list(created)
        draft=created["draft"]
        assert draft["items"][0]["expectedPoints"] and draft["items"][0]["followUps"]
        print("Draft and critic OK",stats,flush=True)
        updated=handle_message(Turn(message="Pehle sawaal ka time 7 minute kar do",**draft))
        assert updated["draft"]["items"][0]["minutes"]==7
        assert updated["draft"]["items"][0]["id"]==draft["items"][0]["id"]
        print("Hinglish edit OK",stats)
    except ValueError as e:
        raise SystemExit(str(e) if type(e) is ValueError else "Validation failed")

if __name__=="__main__":
    run()
