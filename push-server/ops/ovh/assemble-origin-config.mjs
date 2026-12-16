/** Combine encrypted OVH migration bindings into a one-use mode-0600 tmpfs config. */
import {createDecipheriv} from 'node:crypto';
import {closeSync,constants,fstatSync,statfsSync,openSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';

const keyRoot=join(homedir(),'hassoun-backup-keys'), vaultRoot=join(homedir(),'hassoun-web-rehearsal');
const groups=[
 ['delivery-stage','hassoun-delivery',['VAPID_PRIVATE_KEY','FIREBASE_SERVICE_ACCOUNT_JSON','RESEND_API_KEY','EMAIL_FROM'],['EXPO_ACCESS_TOKEN','EMAIL_LINK_SECRET','EMAIL_REPLY_TO']],
 ['parity-stage-20261216','hassoun-parity',['ALEXA_ACCOUNT_LINK_CLIENT_SECRET','GITHUB_SCHEDULE_TOKEN'],[]],
];
function privateBytes(path,max){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
  const s=fstatSync(fd);
  if(!s.isFile() || (s.mode&0o077)!==0 || s.size<=0 || s.size>max)throw Error('Unsafe secret input');
  const bytes=readFileSync(fd);
  if(bytes.length!==s.size)throw Error('Secret input changed');
  return bytes;
 }finally{closeSync(fd);}
}
const declared={
  SCHEDULE_URL:'https://raw.githubusercontent.com/Hassoun911/HASSOUN/main/windsor_islamic_association_2026_prayer_times.json',
  ALLOWED_WEB_ORIGIN:'https://hassoun.app',
  PUBLIC_APP_URL:'https://hassoun.app/',
  PUBLIC_API_URL:'https://wopt-prayer-push.wopt-windsor.workers.dev',
  GLOBAL_PRAYER_API_BASE:'https://api.aladhan.com/v1',
  VAPID_PUBLIC_KEY:'BNjENcU2OXt9nFVsqHm6Fs6tnq8iz3qJxSlK10u4PrXRqCffqHXArDb0F8eMVcW_EKItPBi09oY9l9txJkJdnWs',
  VAPID_SUBJECT:'https://hassoun.app/',
  CF_AI_ACCOUNT_ID:'f883431754898c8aaf1d551a33e7641d',
};
function loadGroup(folder,name,required,optional){
 const key=privateBytes(join(keyRoot,folder,name+'.stage.key'),32);
 let head,tail,raw;
 try{
  const b=privateBytes(join(vaultRoot,folder,name+'.stage.aes256gcm'),65536);
  if(key.length!==32||b.length<=28)throw Error('Invalid envelope');
  const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));
  d.setAuthTag(b.subarray(12,28));
  head=d.update(b.subarray(28));tail=d.final();
  raw=Buffer.concat([head,tail]);
  const v=JSON.parse(raw);
  for(const k of required)if(typeof v[k]!=='string'||!v[k].trim())throw Error('Missing required secret');
  for(const k of [...required,...optional])if(typeof v[k]==='string'&&v[k].trim())declared[k]=v[k];
 }finally{key.fill(0);head?.fill(0);tail?.fill(0);raw?.fill(0);}
}
let fd,target,complete=false,token;
try{
 if(process.argv.length!==3)throw Error('Expected new config path on tmpfs');
 target=process.argv[2];
 for(const group of groups)loadGroup(...group);
 token=privateBytes(join(keyRoot,'ovh-ai-token'),4096);
 declared.CF_AI_TOKEN=token.toString('utf8').trim();
 if(!declared.CF_AI_TOKEN||/\s/.test(declared.CF_AI_TOKEN))throw Error('Invalid AI credential');
 const firebase=JSON.parse(declared.FIREBASE_SERVICE_ACCOUNT_JSON);
 if(!firebase.private_key||!firebase.project_id||!firebase.client_email)throw Error('Invalid Firebase identity');
 fd=openSync(target,constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_WRONLY,0o600);
 if(statfsSync('/proc/self/fd/'+fd).type!==0x01021994)throw Error('Configuration destination must be tmpfs');
 writeFileSync(fd,JSON.stringify(declared));
 complete=true;
 console.log('PASS read-only binding preparation; optional bindings staged: '+groups.flatMap(g=>g[3]).filter(k=>k in declared).length+'/'+groups.flatMap(g=>g[3]).length);
}catch{
 console.error('Could not safely prepare the OVH configuration');
 process.exitCode=1;
}finally{
 token?.fill(0);
 if(fd!==undefined){closeSync(fd);if(!complete)unlinkSync(target);}
}
