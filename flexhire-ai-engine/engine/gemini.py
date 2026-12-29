"""Server-only Google transport. No fallback to a paid provider."""
import json
import os
import re
import time
from pathlib import Path
from contextvars import ContextVar
import httpx

MODEL = "gemini-3.6-flash"
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
ENV = Path(__file__).resolve().parents[1] / ".env"
metrics = ContextVar("metrics", default=None)


def key(name="STUDIO_GEMINI_KEY"):
    if os.getenv("STUDIO_OFFLINE") == "1":
        return ""
    value = os.getenv(name, "").strip()
    if not value and ENV.is_file():
        for line in ENV.read_text(encoding="utf-8-sig").splitlines():
            field, _, raw = line.partition("=")
            if field.strip() == name:
                value = raw.strip().strip("'\"")
    return value if re.fullmatch(r"[\w.-]{20,256}", value) else ""


def request(system, data, schema, limit, temperature):
    secret = key()
    if not secret:
        raise ValueError("Gemini is not configured. Open AI options for setup.")
    # A free-tier project can use submitted data for product improvement.
    text = json.dumps(data, ensure_ascii=False)
    if re.search(r"AQ\.[\w-]{25,}|AIza[\w-]{30,}|gh[pousr]_[\w]{25,}|-----BEGIN .*PRIVATE KEY|sk-[\w-]{24,}", text):
        raise ValueError("Remove credentials from your message and draft before retrying.")
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": text}]}],
        "generationConfig": {
            "responseMimeType": "application/json", "responseJsonSchema": schema,
            "maxOutputTokens": max(limit, 4096), "temperature": temperature,
        },
    }
    stats = metrics.get()
    with httpx.Client(timeout=35, trust_env=False) as client:
        for attempt in range(3):
            if stats is not None:
                stats["calls"] += 1
                stats["retries"] += int(attempt > 0)
            try:
                response = client.post(URL, headers={"x-goog-api-key": secret}, json=payload)
            except httpx.HTTPError:
                raise ValueError("Gemini connection interrupted. Please retry.") from None
            status = response.status_code
            if status == 429 or status >= 500:
                if attempt < 2:
                    time.sleep(2 ** attempt)
                    continue
                raise ValueError("Gemini quota reached. Retry later or add questions manually."
                                 if status == 429 else "Gemini is unavailable. Please retry.")
            if status == 403 and "free tier is not available" in response.text.lower():
                raise ValueError("Gemini free tier unavailable for this project. Add questions manually or check AI Studio.")
            if status != 200:
                raise ValueError("Check the Gemini key and free-tier model access."
                                 if status in (401,403,404) else "Gemini rejected the request. Try a shorter prompt.")
            try:
                body = response.json()
                if stats is not None:
                    stats["tokens"] += body.get("usageMetadata", {}).get("totalTokenCount", 0)
                parts = body["candidates"][0]["content"]["parts"]
                return json.loads("".join(p["text"] for p in parts if not p.get("thought")))
            except (ValueError, IndexError, KeyError, TypeError):
                return {}  # The schema validator can request one repair.
