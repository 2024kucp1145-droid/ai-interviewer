"""Apply a Windows hard CPU cap before starting any local inference process."""
import ctypes as ct
from ctypes import wintypes as wt
import sys

def limit_job():
    if sys.platform!='win32':
        raise RuntimeError('The capped Qwen launcher requires Windows.')
    win=ct.WinDLL('kernel32',use_last_error=True)
    class Rate(ct.Structure):
        _fields_=[('flags',wt.DWORD),('rate',wt.DWORD)]
    def api(name,r,*args):
        fn=getattr(win,name)
        fn.argtypes=args
        fn.restype=r
        return fn
    create=api('CreateJobObjectW',wt.HANDLE,wt.LPVOID,wt.LPCWSTR)
    assign=api('AssignProcessToJobObject',wt.BOOL,wt.HANDLE,wt.HANDLE)
    setinfo=api('SetInformationJobObject',wt.BOOL,wt.HANDLE,ct.c_int,wt.LPVOID,wt.DWORD)
    query=api('QueryInformationJobObject',wt.BOOL,wt.HANDLE,ct.c_int,wt.LPVOID,wt.DWORD,wt.LPVOID)
    contains=api('IsProcessInJob',wt.BOOL,wt.HANDLE,wt.HANDLE,ct.POINTER(wt.BOOL))
    job=create(None,None)
    proc=api('GetCurrentProcess',wt.HANDLE)()
    def require(ok):
        if not ok:raise ct.WinError(ct.get_last_error())
    require(job)
    config=Rate(1|4,800)
    require(setinfo(job,15,ct.byref(config),ct.sizeof(config)))
    require(assign(job,proc))
    actual=Rate()
    require(query(job,15,ct.byref(actual),ct.sizeof(actual),None))
    if actual.flags!=5 or actual.rate!=800:
        raise RuntimeError('CPU cap unavailable')
    def verify(handle):
        inside=wt.BOOL()
        require(contains(handle,job,ct.byref(inside)))
        if not inside.value:raise RuntimeError('Process outside capped job')
    verify(proc)
    print('Hard cap verified: 8% of system CPU, one inference thread.',flush=True)
    return verify
