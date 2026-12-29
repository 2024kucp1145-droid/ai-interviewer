"""Bounded, browser-scoped replay protection for local turn requests."""
from collections import OrderedDict, deque
from hashlib import sha256
import logging
from threading import Lock
from time import monotonic

from fastapi import HTTPException
from engine.gemini import metrics
from engine.turn import handle_message
from intelligence import provider

guard = Lock()
sessions = OrderedDict()


class Session:
    def __init__(self):
        self.lock = Lock()
        self.history = OrderedDict()
        self.recent = deque()

    def run(self, turn, message_id):
        if not self.lock.acquire(blocking=False):
            raise HTTPException(409, "Still working on your last message.")
        stats = dict(calls=0, retries=0, tokens=0)
        token = metrics.set(stats)
        start = monotonic()
        try:
            fingerprint = sha256(turn.model_dump_json().encode()).digest()
            if message_id in self.history:
                previous, result = self.history[message_id]
                if previous != fingerprint:
                    raise HTTPException(409, "This message has already been processed.")
                return result
            while self.recent and start - self.recent[0] >= 60:
                self.recent.popleft()
            if len(self.recent) >= 45:
                raise HTTPException(429, "Give me a moment and retry.")
            self.recent.append(start)
            result = handle_message(turn)
            if message_id:
                self.history[message_id] = fingerprint, result
                if len(self.history) > 25:
                    self.history.popitem(last=False)
            return result
        finally:
            metrics.reset(token)
            self.lock.release()
            logging.getLogger("studio").info("provider=%s latency_ms=%d stats=%s",
                provider(), (monotonic()-start)*1000, stats)


def get_session(key):
    with guard:
        if key not in sessions:
            if len(sessions) >= 32:
                sessions.popitem(last=False)
            sessions[key] = Session()
        sessions.move_to_end(key)
        return sessions[key]
