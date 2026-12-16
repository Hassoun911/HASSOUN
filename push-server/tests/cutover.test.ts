import {describe,test,expect,vi} from 'vitest';
import {throughCutover,handlesScheduled,originAuthHeader} from '../src/cutover';
const host='https://wopt-prayer-push.wopt-windsor.workers.dev';
const key='a'.repeat(64);
const edge={HASSOUN_CUTOVER_MODE:'edge',HASSOUN_ORIGIN_KEY:key};
const readOnly={...edge,HASSOUN_CUTOVER_MODE:'edge-read-only'};
const make=(path:string,options?:RequestInit)=>new Request(host+path,options);
const old=()=>Response.json({from:'D1'});
describe('Hassoun cutover guard',()=>{
  test('source mode preserves requests and tick',async()=>{
    expect((await throughCutover(make('/app/runtime'),{},old)).status).toBe(200);
    expect(handlesScheduled({})).toBe(true);
    expect(handlesScheduled({HASSOUN_CUTOVER_MODE:'source'})).toBe(true);
  });
  test('freeze bypasses all unknown or mutating paths including GET verification',async()=>{
    const frozen={HASSOUN_CUTOVER_MODE:'freeze'};
    const legacy=vi.fn(old),send=vi.fn<typeof fetch>();
    expect((await throughCutover(make('/health'),frozen,legacy,send)).headers.get('x-hassoun-cutover')).toBe('source-frozen');
    for(const p of ['/app/runtime','/email/subscribers/verify?token=fixture','/voice/alexa/context','/location-usage','/admin/me'])expect((await throughCutover(make(p),frozen,legacy,send)).status).toBe(503);
    expect((await throughCutover(make('/health',{method:'POST'}),frozen,legacy,send)).status).toBe(503);
    expect((await throughCutover(make('/health'),{HASSOUN_CUTOVER_MODE:'typo'},legacy,send)).status).toBe(200);
    expect((await throughCutover(make('/app/runtime'),{HASSOUN_CUTOVER_MODE:'typo'},legacy,send)).status).toBe(503);
    expect(legacy).toHaveBeenCalledTimes(2);
    expect(send).not.toHaveBeenCalled();
    for(const env of [edge,readOnly,frozen,{HASSOUN_CUTOVER_MODE:'typo'}])expect(handlesScheduled(env)).toBe(false);
  });
  test('read-only edge rejects cookies, authorization, and writes',async()=>{
    const send=vi.fn<typeof fetch>().mockResolvedValue(Response.json({fixture:true}));
    for(const req of [make('/app/runtime',{method:'POST'}),make('/admin/me',{headers:{Cookie:'session=fixture'}}),make('/admin/me',{headers:{Authorization:'Bearer fixture'}}),make('/email/subscribers/verify')]){
      expect((await throughCutover(req,readOnly,old,send)).status).toBe(503);
    }
    expect(send).not.toHaveBeenCalled();
    expect((await throughCutover(make('/app/runtime'),readOnly,old,send)).status).toBe(200);
  });
  test('compatibility preserves request shape, CORS, cookies, query and redirects without replay',async()=>{
    const send=vi.fn<typeof fetch>().mockImplementation(async(input)=>{
      expect(input).toBeInstanceOf(Request); const request=input as Request;
      expect(request.url).toBe('https://api-origin.hassoun.app/admin/login?from=ios%2Fandroid');
      expect(request.method).toBe('POST');expect(request.redirect).toBe('manual');
      expect(request.headers.get('authorization')).toBe('Bearer fixture');
      expect(request.headers.get('cookie')).toBe('prior=fixture');
      expect(request.headers.get('origin')).toBe('https://admin.hassoun.app');
      expect(request.headers.get(originAuthHeader)).toBe(key);
      expect(request.headers.has('x-forwarded-host')).toBe(false);
      expect(await request.json()).toEqual({email:'synthetic@example.invalid'});
      const h=new Headers({location:host+'/app/runtime','access-control-allow-origin':'https://admin.hassoun.app',[originAuthHeader]:key});
      h.append('set-cookie','first=fixture; Secure; HttpOnly'); h.append('set-cookie','second=fixture; Secure');
      return new Response(null,{status:303,headers:h});
    });
    const legacy=vi.fn(old);
    const request=make('/admin/login?from=ios%2Fandroid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer fixture',Cookie:'prior=fixture',Origin:'https://admin.hassoun.app','x-forwarded-host':'client.invalid',[originAuthHeader]:'untrusted'},body:JSON.stringify({email:'synthetic@example.invalid'})});
    const response=await throughCutover(request,edge,legacy,send);
    expect(response.status).toBe(303);expect(response.headers.getSetCookie()).toHaveLength(2);
    expect(response.headers.get('location')).toBe(host+'/app/runtime');
    expect(response.headers.get('access-control-allow-origin')).toBe('https://admin.hassoun.app');
    expect(response.headers.has(originAuthHeader)).toBe(false);
    expect(legacy).not.toHaveBeenCalled();
  });
  test('failures cannot fall back to D1 or leak the new origin',async()=>{
    const legacy=vi.fn(old);
    const bad=vi.fn<typeof fetch>().mockRejectedValue(Error('network failure'));
    expect((await throughCutover(make('/health'),edge,legacy,bad)).status).toBe(502);
    expect((await throughCutover(make('/health'),{HASSOUN_CUTOVER_MODE:'edge'},legacy,bad)).status).toBe(503);
    const redirect=vi.fn<typeof fetch>().mockResolvedValue(new Response(null,{status:302,headers:{location:'https://api-origin.hassoun.app/app/runtime'}}));
    expect((await throughCutover(make('/health'),edge,legacy,redirect)).status).toBe(502);
    expect(legacy).not.toHaveBeenCalled();
  });
});
