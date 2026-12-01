import { describe,it,expect,vi } from "vitest";
import { handleIptvLocationPairing } from "../src/iptvLocationPairing";
import type { Env } from "../src/types";

function fixture(){
  const rows=new Map<string,{receiver:string;expires:number;payload:string|null}>();
  const env={DB:{prepare(sql:string){return {bind(...args:any[]){
    return {async run(){
      let changes=0;
      if(sql.startsWith("DELETE")&&sql.includes("expires_at <=")){
        for(const [k,v] of rows)if(v.expires<=args[0]){rows.delete(k);changes++}
      }else if(sql.startsWith("INSERT")){
        if(rows.size<2000){rows.set(args[0],{receiver:args[1],expires:args[2],payload:null});changes=1}
      }else if(sql.startsWith("UPDATE")){
        const v=rows.get(args[1]);if(v&&v.expires>args[2]&&v.payload===null){v.payload=args[0];changes=1}
      }else if(sql.startsWith("DELETE")){
        const v=rows.get(args[0]);if(v&&v.receiver===args[1]&&(args.length===2||(v.expires>args[2]&&v.payload!==null))){rows.delete(args[0]);changes=1}
      }else throw Error(sql);
      return {meta:{changes}};
    },async first(){
      const v=rows.get(args[0]);return v&&v.receiver===args[1]&&v.expires>args[2]?{payload:v.payload}:null;
    }};
  }}}}} as unknown as Env;
  const call=(path:string,body:any={},origin?:string)=>handleIptvLocationPairing(new Request("https://example.com/iptv/pair/"+path,{method:"POST",headers:{"Content-Type":"application/json",...(origin?{Origin:origin}:{})},body:JSON.stringify(body)}),env);
  const start=async()=>{const r=await call("start");expect(r.status).toBe(200);return r.json() as Promise<{token:string;receiver:string;phoneUrl:string;expiresAt:number}>};
  return {call,start,rows,env};
}
describe("IPTV location pairing",()=>{
  it("keeps receiver secret out of QR and consumes one location only",async()=>{
    const {start,call,rows}=fixture();const s=await start();
    expect(s.phoneUrl).toBe("https://example.com/iptv/pair/phone#"+s.token);
    expect(s.phoneUrl).not.toContain(s.receiver);
    expect([...rows.keys()]).not.toContain(s.token);
    expect(await (await call("poll",s)).json()).toEqual({pending:true});
    expect((await call("submit",{token:s.token,latitude:42.3149,longitude:-83.0364,timezone:"America/Toronto"})).status).toBe(200);
    expect((await call("submit",{token:s.token,latitude:0,longitude:0,timezone:"UTC"})).status).toBe(410);
    expect((await call("poll",{...s,receiver:"a".repeat(64)})).status).toBe(410);
    expect(await (await call("poll",s)).json()).toEqual({pending:false,location:{latitude:42.31,longitude:-83.04,timezone:"America/Toronto"}});
    expect((await call("poll",s)).status).toBe(410);
    expect(rows.size).toBe(0);
  });
  it("rejects expired and cancelled sessions",async()=>{
    const {start,call}=fixture();const s=await start();
    const spy=vi.spyOn(Date,"now").mockReturnValue(s.expiresAt+1);
    try{expect((await call("poll",s)).status).toBe(410);expect((await call("submit",{token:s.token,latitude:0,longitude:0,timezone:"UTC"})).status).toBe(410)}finally{spy.mockRestore()}
    const t=await start();expect((await call("cancel",t)).status).toBe(200);expect((await call("poll",t)).status).toBe(410);
  });
  it("validates location, token, origin and request limits",async()=>{
    const {start,call}=fixture();const s=await start();
    expect((await call("submit",{token:s.token,latitude:91,longitude:0,timezone:"UTC"})).status).toBe(400);
    expect((await call("submit",{token:s.token,latitude:0,longitude:0,timezone:"Invalid/Zone"})).status).toBe(400);
    expect((await call("poll",{token:"bad"})).status).toBe(400);
    expect((await call("poll",s,"https://other.example")).status).toBe(403);
    expect((await call("poll",{...s,padding:"x".repeat(3000)})).status).toBe(413);
  });
});
