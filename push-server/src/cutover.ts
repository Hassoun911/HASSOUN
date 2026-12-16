/** Request/scheduler ownership guard. Never fall back to Cloudflare after proxying a request. */
type CutoverEnv = {
  HASSOUN_CUTOVER_MODE?: string;
  HASSOUN_ORIGIN_KEY?: string;
  ALLOWED_WEB_ORIGIN?: string;
};
const origin = 'https://api-origin.hassoun.app';
export const originAuthHeader = 'x-hassoun-origin-auth';
const frozenReads = new Set(['/health','/config']);
const strip = ['connection','keep-alive','proxy-authorization','proxy-authenticate','te','trailer','transfer-encoding','upgrade','host','forwarded','x-forwarded-host','x-forwarded-proto','x-forwarded-for',originAuthHeader];

export function handlesScheduled(env: CutoverEnv) {
  return env.HASSOUN_CUTOVER_MODE === undefined || env.HASSOUN_CUTOVER_MODE === 'source';
}

function blocked(request: Request, env: CutoverEnv, status: 502 | 503) {
  const h = new Headers({'Cache-Control':'no-store','Retry-After':'60','Vary':'Origin'});
  const source = request.headers.get('origin');
  if(source && [env.ALLOWED_WEB_ORIGIN,'https://hassoun.app','https://admin.hassoun.app'].includes(source)){
    h.set('Access-Control-Allow-Origin',source);
    h.set('Access-Control-Allow-Headers','Authorization, Content-Type');
    h.set('Access-Control-Allow-Methods','GET,POST,DELETE,PATCH,OPTIONS');
  }
  return Response.json({ok:false,error:status===503?'Service temporarily read-only':'Backend temporarily unavailable'},{status,headers:h});
}

export async function throughCutover(request:Request, env:CutoverEnv, legacy:()=>Response|Promise<Response>, send:typeof fetch = fetch){
  if(handlesScheduled(env))return legacy();
  const url = new URL(request.url);
  const publicProbe = request.method==='GET' && frozenReads.has(url.pathname);
  if(env.HASSOUN_CUTOVER_MODE!=='edge' && env.HASSOUN_CUTOVER_MODE!=='edge-read-only') {
    if(publicProbe) {
      const result=await legacy();
      const h=new Headers(result.headers);h.set('Cache-Control','no-store');h.set('X-Hassoun-Cutover','source-frozen');
      return new Response(result.body,{status:result.status,headers:h});
    }
    return blocked(request,env,503);
  }
  if(env.HASSOUN_CUTOVER_MODE==='edge-read-only' && (request.headers.has('authorization') || request.headers.has('cookie') || !(publicProbe || (request.method==='GET'&&['/app/runtime','/admin/me'].includes(url.pathname)) || (request.method==='OPTIONS'&&['/health','/config','/app/runtime','/admin/me'].includes(url.pathname)))))return blocked(request,env,503);
  if(!/^[a-f0-9]{64}$/.test(env.HASSOUN_ORIGIN_KEY??'') || url.origin===origin)return blocked(request,env,503);
  const target=new URL(origin);
  target.pathname=url.pathname;
  target.search=url.search;
  const h=new Headers(request.headers);
  for(const name of h.get('connection')?.split(',')??[])if(name.trim())h.delete(name.trim());
  for(const name of strip)h.delete(name);
  h.set(originAuthHeader,env.HASSOUN_ORIGIN_KEY!);
  try {
    const forwarded=new Request(target,request);
    const response=await send(new Request(forwarded,{headers:h,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(20000)}));
    // The origin constructs redirects using the established public API URL. Refuse an internal URL if misconfigured.
    const loc=response.headers.get('location');
    if(loc && new URL(loc,url.origin).origin===origin)return blocked(request,env,502);
    const rh=new Headers(response.headers);
    rh.delete(originAuthHeader);rh.set('Cache-Control','no-store');rh.set('X-Hassoun-Cutover','ovh');
    // Workers exposes separate Set-Cookie values through getSetCookie or getAll.
    const sourceHeaders=response.headers as Headers & {getAll?:(name:string)=>string[]};
    const cookies=sourceHeaders.getSetCookie?.()??sourceHeaders.getAll?.('Set-Cookie')??[];
    if(cookies.length){rh.delete('set-cookie');for(const c of cookies)rh.append('set-cookie',c);}
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers:rh});
  } catch {return blocked(request,env,502);}
}
