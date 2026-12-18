import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { MagicBentoPanel } from '@/components/reactbits/MagicBento';

export function AdminCode({ token, owner, onCancel, onVerified }: {
  token: string; owner: boolean; onCancel: () => void; onVerified: (token: string) => void;
}) {
  const [reference, setReference] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <main className="mx-auto max-w-lg px-5 py-16">
    <MagicBentoPanel bodyClassName="p-6">
      <h1 className="font-display text-3xl">Verify admin access</h1>
      <p className="my-4 text-sm text-[var(--muted)]">{owner
        ? 'Request a one-time code at your configured owner email.'
        : 'Request a code from the owner. They choose your role for this session.'} Sign-in expires after 10 minutes.</p>
      <form className="grid gap-4" onSubmit={async e => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          const options = {method:'POST',tokenOverride:token,signal:AbortSignal.timeout(20000)};
          if (reference) {
            const result = await apiFetch<{token:string}>('/api/admin/auth/verify-code', {...options,body:JSON.stringify({code})});
            onVerified(result.token);
          } else {
            const result = await apiFetch<{reference:string}>('/api/admin/auth/request-code', options);
            setReference(result.reference);
          }
        } catch (err) { setError(err instanceof Error ? err.message : 'Verification failed.'); }
        finally { setBusy(false); }
      }}>
        {reference && <>
          <p role="status">{owner ? 'Check your email.' : 'Share this request ID with the owner: ' + reference}</p>
          <label>One-time code<input className="r1-input block w-full" autoComplete="one-time-code" required
            value={code} onChange={e=>setCode(e.target.value)} /></label>
        </>}
        {error && <p role="alert">{error}</p>}
        <button className="r1-btn-primary" disabled={busy}>{busy ? 'Please wait…' : reference ? 'Verify code' : owner ? 'Email my code' : 'Request access'}</button>
        <button type="button" className="r1-btn-secondary" onClick={onCancel}>Back to sign in</button>
      </form>
    </MagicBentoPanel>
  </main>;
}

interface AccessRequest {
  id:string; email:string; permission:string | null; active:boolean; expires:number;
}
export function OwnerApprovals({token}:{token:string}) {
  const [requests,setRequests] = useState<AccessRequest[]>([]);
  const [issued,setIssued] = useState('');
  const [error,setError] = useState('');
  const [revision,refresh] = useState(0);
  useEffect(()=>{
    let active = true;
    apiFetch<{requests:AccessRequest[]}>('/api/admin/access',{tokenOverride:token,signal:AbortSignal.timeout(12000)})
      .then(data=>{if(active) setRequests(data.requests);})
      .catch(()=>{if(active) setError('Unable to load access requests.');});
    return ()=>{active=false;};
  },[token,revision]);

  async function decide(request:AccessRequest, permission?:string) {
    setError('');
    setIssued('');
    try {
      const result = await apiFetch<{code?:string}>('/api/admin/access/'+request.id,{
        tokenOverride:token,method:permission ? 'POST':'DELETE',body:JSON.stringify({permission}),signal:AbortSignal.timeout(12000)
      });
      if (result.code) setIssued(request.email+' · '+permission+' · '+result.code);
      refresh(v=>v+1);
    } catch(err) { setError(err instanceof Error ? err.message : 'Could not update access.'); }
  }

  return <MagicBentoPanel className="mb-5" bodyClassName="grid gap-3 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">Admin access requests</h2>
      <button className="r1-btn-secondary" onClick={()=>{setError('');refresh(v=>v+1);}}>Refresh requests</button>
    </div>
    <p className="text-sm text-[var(--muted)]">Developers manage site content. Administrators can also view users and billing. Sessions last one hour.</p>
    {error && <p role="alert">{error}</p>}
    {issued && <div role="status" className="break-all">Share this one-time code privately with the requester. <strong>{issued}</strong>
      <button className="ml-3 underline" onClick={()=>setIssued('')}>Hide</button></div>}
    {!requests.length && <p>No pending requests or active team sessions.</p>}
    {requests.map(r=><div key={r.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-3">
      <div className="mr-auto break-all">{r.email} · {r.id.slice(0,8)}
        <p className="text-sm">{r.permission || 'Awaiting approval'} · {r.active ? 'Active until' : 'Expires'} {new Date(Number(r.expires)).toLocaleTimeString()}</p></div>
      {!r.permission && <>
        <button className="r1-btn-secondary" onClick={()=>decide(r,'developer')}>Issue developer code</button>
        <button className="r1-btn-secondary" onClick={()=>decide(r,'administrator')}>Issue administrator code</button>
      </>}
      <button className="r1-btn-secondary" onClick={()=>decide(r)}>{r.permission ? 'Revoke' : 'Deny'}</button>
    </div>)}
  </MagicBentoPanel>;
}
