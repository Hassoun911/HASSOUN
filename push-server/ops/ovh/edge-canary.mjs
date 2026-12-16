const header='x-hassoun-origin-auth';
const allowed=new Set(['/health','/app/runtime','/admin/me']);
const methods=new Set(['GET','OPTIONS']);
const secretOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const empty=status=>new Response(null,{status,headers:{'cache-control':'no-store'}});
const check=async (a,b)=>{
  if(!secretOK(a)||!secretOK(b))return false;
  const dig=x=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)).then(y=>new Uint8Array(y));
  const [left,right]=await Promise.all([dig(a),dig(b)]);
  let match=0;for(let i=0;i<left.length;i++)match|=left[i]^right[i];
  return match===0;
};
const eligible=(request,url)=>methods.has(request.method)&&allowed.has(url.pathname)&&!request.headers.has('authorization')&&!request.headers.has('cookie');
export function originGate(next,key){
  if(!secretOK(key))throw Error('A dedicated canary origin key is required');
  return async request=>{
    if(!await check(request.headers.get(header),key))return empty(404);
    if(!eligible(request,new URL(request.url)))return empty(405);
    const clean=new Headers(request.headers);clean.delete(header);
    return next(new Request(request,{headers:clean}));
  };
}
export function makeCanary(fetchOrigin=fetch) {
  return {async fetch(request,env){
    const client=new URL(request.url);
    if(!eligible(request,client))return empty(404);
    if(!await check(request.headers.get('x-hassoun-canary-auth'),env.CANARY_ACCESS_KEY))return empty(404);
    if(!secretOK(env.CANARY_ORIGIN_KEY)||env.CANARY_ORIGIN_KEY===env.CANARY_ACCESS_KEY)return empty(503);
    try{
      const target=new URL(env.CANARY_HTTPS_ORIGIN);
      if(target.protocol!=='https:'||target.username||target.password||target.pathname!=='/'||target.search||target.hash||target.origin===client.origin)return empty(503);
      const prefix=env.CANARY_ORIGIN_PREFIX??'';
      if(prefix!==''&&prefix!=='/__hassoun-api-rehearsal-29fc78d3')return empty(503);
      target.pathname=prefix+client.pathname;target.search=client.search;
      const headers=new Headers({[header]:env.CANARY_ORIGIN_KEY});
      for(const name of ['origin','accept','access-control-request-method','access-control-request-headers']){
        const value=request.headers.get(name);if(value!==null)headers.set(name,value);
      }
      const response=await fetchOrigin(target,{method:request.method,headers,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(response.status>=300&&response.status<400)return empty(502);
      const outgoing=new Headers(response.headers);
      for(const name of [header,'x-hassoun-canary-auth','set-cookie','location','content-length','content-encoding'])outgoing.delete(name);
      outgoing.set('cache-control','no-store');
      return new Response(response.body,{status:response.status,headers:outgoing});
    }catch{return empty(502);}
  }};
}
export default makeCanary();
