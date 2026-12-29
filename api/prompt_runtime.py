"""Vercel ASGI entrypoint for the private interview engine."""
import hashlib
import hmac
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "flexhire-ai-engine"))
from fastapi import FastAPI, HTTPException, Request
from website import handle

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/{route:path}")
async def readiness():
    return {"service": "prompt-runtime", "version": 1}


@app.post("/{route:path}")
async def dispatch(request: Request):
    key = os.environ.get("ENCRYPTION_MASTER_KEY", "")
    if len(key) != 64:
        raise HTTPException(503)
    body = await request.body()
    signing = hmac.digest(bytes.fromhex(key), b"flexhire.studio.v1", "sha256")
    expected = hmac.new(signing, body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, request.headers.get("x-studio-signature", "")):
        raise HTTPException(403)
    return await handle(await request.json())
