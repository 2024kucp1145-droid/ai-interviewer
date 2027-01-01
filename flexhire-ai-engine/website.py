"""Private, stateless transport. Trusted Node gateway owns auth and durable snapshots."""
import asyncio
import contextlib
import json
import os
import secrets
import sys
import threading
import time

import httpx
from fastapi import FastAPI, HTTPException, Request
from app import app, Question
from engine import resume

bridge = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
lock = asyncio.Lock()


async def handle(packet):
    # No studio lifespan in this worker. Never open the standalone SQLite journal.
    async with lock:
        try:
            return await dispatch(packet)
        finally:
            resume.rooms.clear()
            resume.attempts.clear()


async def dispatch(packet):
    path = packet["path"]
    body = packet.get("body")
    if path=="draft":
        from planner import spoken,coding
        role=str(body.get("role",""))[:120]
        brief=str(body.get("brief",""))[:3000]
        tool=str(body.get("tools","")).lower()
        rows=[]
        for i in range(min(int(body.get("count",1)),30)):
            if 'compiler' in tool or 'coding' in tool or ('mixed' in tool and i%2):
                q=dict(**coding("",i),mode="code")
            else:
                q=dict(kind="voice",mode="written" if "written" in tool else "voice",
                       text=spoken(role,i,False,brief))
            rows.append(dict(**q,source="Local role draft",modeOverride=True,difficulty="medium"))
        return dict(status=200,data=rows)
    snapshot = packet.get("state")
    now = time.monotonic()
    if snapshot:
        room = snapshot["room"]
        room["private"] = {k:Question.model_validate(v) for k,v in room["private"].items()}
        room["expires"] = now + 86400
        resume.rooms["website"] = room
        if snapshot.get("attempt"):
            a = snapshot["attempt"]
            a.update(expires=room["expires"],lock=threading.Lock())
            if not a["done"] and a["clock"]["start"] is not None:
                delta = snapshot["offset"] - (time.time()-now)
                for k in ("start","last"):
                    a["clock"][k]+=delta
            resume.attempts[a["token"]]=a
        if path.startswith("resume/"):
            body.update(room="website",key=room["reportKey"])
        elif path=="candidate/start":
            if snapshot.get("attempt"):
                path="candidate/recover"
                body=dict(session=a["token"],turn=0)
            else:
                body["room"]="website"
        elif path.startswith("candidate/") and body is not None:
            if not snapshot.get("attempt"):return dict(status=409,data={"detail":"Start this interview first."})
            body["session"]=a["token"]
    headers={"X-Message-Id":packet.get("event","")}
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
            base_url="http://localhost",cookies={"studio_session":packet["scope"]}) as client:
        url="/api/"+path
        res=await (client.get(url) if body is None else client.post(url,json=body,headers=headers))
    data=res.json()
    if res.is_error:return dict(status=res.status_code,data=data)
    # Advance within the same authenticated snapshot. Never disclose the next
    # workspace until the previous answer has been validated and accepted.
    if (packet.get("openNext") and path=="candidate/answer" and snapshot
            and data.get("awaitingReady")):
        live=resume.attempts[body["session"]]
        if not live["done"] and live["turn"]==data["turn"]:
            try:
                data=resume.ready(resume.Ready(session=body["session"],turn=data["turn"]))
            except HTTPException:
                # Keep the accepted answer. The normal ready UI can retry.
                pass
        else:
            # A delayed replay must never re-open an already answered turn.
            data=resume.current(live)
    if path=="approve":
        room=resume.rooms[data.pop("candidateRoom")]
        data.pop("reportKey")
        snapshot=dict(room=room)
    if snapshot:
        if resume.attempts:
            attempt=next(iter(resume.attempts.values()))
            snapshot.update(attempt={k:v for k,v in attempt.items() if k!="lock"},offset=time.time()-time.monotonic())
            if path.startswith("candidate/") and "session" in data:
                data["session"]="website"
            if packet["path"]=="candidate/start":data["session"]="website"
        snapshot["room"]["private"]={k:v.model_dump() for k,v in room["private"].items()}
    return dict(status=200,data=data,state=snapshot)


@bridge.post("/dispatch")
async def remote(req:Request):
    key=os.getenv("STUDIO_BRIDGE_SECRET","")
    if len(key)<32 or not secrets.compare_digest(req.headers.get("authorization",""),"Bearer "+key):
        raise HTTPException(403)
    return await handle(await req.json())


async def run():
    for line in sys.stdin:
        try:
            with contextlib.redirect_stdout(sys.stderr):
                response=await handle(json.loads(line))
            output=json.dumps(response,allow_nan=False)
        except Exception as exc:
            print(type(exc).__name__,file=sys.stderr)
            output=json.dumps(dict(status=503,data={"detail":"Interview engine unavailable. Please retry."}))
        print(output,flush=True)


if __name__=="__main__":
    asyncio.run(run())
