const MODELS=new Set(['@cf/meta/llama-3.1-8b-instruct']);
export function aiBinding(account, key, send=fetch) {
  if (!account && !key) return undefined;
  if (!/^[a-f0-9]{32}$/.test(account ?? '') || !key) throw Error('Incomplete Workers AI configuration');
  return {
    async run(model, input) {
      if (!MODELS.has(model) || input?.stream) throw Error('Unsupported timetable AI request');
      const payload=JSON.stringify(input);
      if (Buffer.byteLength(payload)>512*1024) throw Error('Timetable AI input too large');
      const endpoint=new URL('/client/v4/accounts/'+account+'/ai/run/'+model,'https://api.cloudflare.com');
      const r=await send(endpoint,{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
        headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:payload
      }).catch(()=>{throw Error('Workers AI request failed')});
      if (!r.ok) throw Error('Workers AI request failed (HTTP '+r.status+')');
      const data=await r.json().catch(()=>null);
      if (data?.success!==true || data.result==null) throw Error('Workers AI returned no result');
      return data.result;
    }
  };
}
