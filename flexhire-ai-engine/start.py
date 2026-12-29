"""Local studio. Qwen is off unless explicitly selected at startup."""
import os,sys,subprocess,secrets,time,hashlib
from pathlib import Path
import httpx,uvicorn
ROOT=Path(__file__).parent
if __name__=='__main__':
    os.environ.pop('STUDIO_AI_KEY',None)
    service=None
    try:
        if '--qwen' in sys.argv:
            from cpu_guard import limit_job
            verify=limit_job()
            weights=ROOT/'models/qwen.gguf'
            with weights.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!='6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e':
                    raise SystemExit('Unexpected model checksum')
            key=secrets.token_hex(32)
            service=subprocess.Popen([str(ROOT/'models/llama-server.exe'),'-m',str(weights),
                '--host','127.0.0.1','--port','18186','-c','4096','-t','1','-tb','1','--parallel','1',
                '--no-webui','--no-warmup','--poll','0','--poll-batch','0','--threads-http','1'],
                env={**os.environ,'LLAMA_API_KEY':key},creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS,
                stderr=subprocess.DEVNULL)
            verify(service._handle)
            for _ in range(100):
                if service.poll() is not None:raise SystemExit('Local model stopped')
                try:
                    with httpx.Client(trust_env=False,timeout=1) as client:
                        url='http://127.0.0.1:18186/v1/models'
                        if client.get(url,headers={'Authorization':'Bearer '+key}).status_code==200:
                            if client.get(url).status_code!=401:raise SystemExit('Model requires authentication')
                            os.environ['STUDIO_AI_KEY']=key
                            break
                except httpx.HTTPError:pass
                time.sleep(.5)
            else:raise SystemExit('Model not ready')
        elif '--ollama' not in sys.argv:
            os.environ.pop('OLLAMA_MODEL',None)
        if '--check' in sys.argv:
            from intelligence import questions
            result=questions('Frontend Developer','Ask one short question about React.',1,[])
            print(result,flush=True)
            if not result:raise SystemExit('No generated question')
        else:
            uvicorn.run('app:app',host='127.0.0.1',port=8176,access_log=False,log_level='warning')
    finally:
        if service is not None:
            service.terminate()
            service.wait(timeout=5)
