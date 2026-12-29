"""Atomic, user-bound recovery journal for the Windows standalone studio."""
import ctypes
import json
import os
import sqlite3
import threading
import time
from pathlib import Path
from contextlib import closing

path=None

class Blob(ctypes.Structure):
    _fields_=[("size",ctypes.c_uint32),("data",ctypes.c_void_p)]


def protect(data,decode=False):
    buf=ctypes.create_string_buffer(data)
    src=Blob(len(data),ctypes.addressof(buf))
    dst=Blob()
    fn=ctypes.windll.crypt32.CryptUnprotectData if decode else ctypes.windll.crypt32.CryptProtectData
    if not fn(ctypes.byref(src),None,None,None,None,1,ctypes.byref(dst)):
        raise ctypes.WinError()
    try:return ctypes.string_at(dst.data,dst.size)
    finally:ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(dst.data))


def boot(rooms,attempts,question,location=None):
    global path
    if os.name!="nt":return
    protect(b"studio readiness")
    path=location or Path(__file__).resolve().parents[1]/"runtime"/("offline.db" if os.getenv("STUDIO_OFFLINE") else "interview.db")
    path.parent.mkdir(parents=True,exist_ok=True)
    with closing(sqlite3.connect(path)) as db,db:
        db.execute("CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, until REAL, data BLOB)")
        db.execute("DELETE FROM records WHERE until<=?",(time.time(),))
        for expiry,raw in db.execute("SELECT until,data FROM records ORDER BY rowid"):
            typ,key,row,offset=json.loads(protect(raw,True))
            row["expires"]=time.monotonic()+expiry-time.time()
            if typ=="room":
                row["private"]={k:question.model_validate(v) for k,v in row["private"].items()}
                rooms[key]=row
            else:
                row["lock"]=threading.Lock()
                t=row["clock"]
                if t["start"] is not None:
                    for k in ("start","last"):t[k]+=offset-(time.time()-time.monotonic())
                attempts[key]=row


def save(*entries):
    if path is None:return
    import hashlib
    offset=time.time()-time.monotonic()
    with closing(sqlite3.connect(path)) as db,db:
        db.execute("DELETE FROM records WHERE until<=?",(time.time(),))
        for typ,key,data in entries:
            row={k:v for k,v in data.items() if k!="lock"}
            raw=json.dumps([typ,key,row,offset],default=lambda x:x.model_dump(),separators=(",",":")).encode()
            db.execute("INSERT OR REPLACE INTO records VALUES(?,?,?)",
                       (hashlib.sha256(key.encode()).hexdigest(),data["expires"]+offset,protect(raw)))


def purge():
    if path is None:return
    with closing(sqlite3.connect(path)) as db,db:
        db.execute("DELETE FROM records WHERE until<=?",(time.time(),))
