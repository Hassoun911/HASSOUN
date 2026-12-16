import app from './worker.compiled.mjs';
import {createRuntime,openBindings,runTick} from './runtime.mjs';
import {existsSync} from 'node:fs';

const [operation,dir,config]=process.argv.slice(2);
if(!['serve','tick'].includes(operation)||!dir||!config)throw Error('Use serve|tick, database directory, and private config');
if(operation==='tick'&&(process.env.HASSOUN_LIVE!=='1'||!existsSync(dir+'/scheduler.enabled')))throw Error('OVH scheduler disabled');
const {db,env}=openBindings(dir,config);
if(operation==='tick'){
  try {await runTick(app,env,Date.now());} finally {db.close();}
}else{
  const svc=createRuntime({app,env,publicApi:env.PUBLIC_API_URL,readOnly:process.env.HASSOUN_LIVE!=='1'});
  const port=Number(process.env.PORT??'8765');
  svc.server.listen(port,process.env.HASSOUN_BIND_HOST??'127.0.0.1');
  let stopping=false;
  const stop=async()=>{if(stopping)return;stopping=true;await svc.drain();db.close();};
  process.on('SIGTERM',()=>void stop());
  process.on('SIGINT',()=>void stop());
}
