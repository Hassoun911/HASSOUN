/** Decrypt the one-time final transfer on OVH; never write plaintext to disk. */
import {createDecipheriv,createHash,createPrivateKey,createPublicKey,diffieHellman,hkdfSync,timingSafeEqual} from 'node:crypto';
import {closeSync,constants,fstatSync,statfsSync,openSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const limit=32*1024*1024;
const keyPrefix=Buffer.from('302a300506032b656e032100','hex');
const info=Buffer.from('hassoun-d1-transfer-v1');
const file=(name,max)=>{
  const fd=openSync(name,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{
    const s=fstatSync(fd);
    if(!s.isFile()||(s.mode&0o077)!==0||s.size<=0||s.size>max)throw Error('Refusing unsafe input file');
    const b=readFileSync(fd);
    if(b.length!==s.size)throw Error('Input file changed');
    return b;
  }finally {closeSync(fd);}
};
export function openEnvelope(envelope,privateKey,digest){
  if(!/^[a-f0-9]{64}$/.test(digest)||!timingSafeEqual(createHash('sha256').update(envelope).digest(),Buffer.from(digest,'hex')))throw Error('Encrypted receipt digest mismatch');
  if(envelope.length<1100||envelope.length>limit||!envelope.subarray(0,4).equals(Buffer.from('HD1A'))||!envelope.subarray(4,16).equals(keyPrefix))throw Error('Unknown envelope format');
  const peer=createPublicKey({key:envelope.subarray(4,48),format:'der',type:'spki'});
  const pk=createPrivateKey(privateKey);
  if(pk.asymmetricKeyType!=='x25519'||peer.asymmetricKeyType!=='x25519')throw Error('Wrong transfer key type');
  const shared=diffieHellman({privateKey:pk,publicKey:peer});
  const key=Buffer.from(hkdfSync('sha256',shared,Buffer.alloc(0),info,32));
  const cipher=createDecipheriv('aes-256-gcm',key,envelope.subarray(48,60));
  cipher.setAAD(envelope.subarray(0,60)); cipher.setAuthTag(envelope.subarray(60,76));
  let pending,tail;
  try{pending=cipher.update(envelope.subarray(76));tail=cipher.final();return Buffer.concat([pending,tail]);}
  finally{shared.fill(0);key.fill(0);pending?.fill(0);tail?.fill(0);}
}
function writeTmpfs(name,raw){
  const fd=openSync(name,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  let ok=false;
  try{
    if(statfsSync(`/proc/self/fd/${fd}`).type!==0x01021994)throw Error('Plaintext output must be on Linux tmpfs');
    writeFileSync(fd,raw);ok=true;
  }finally{closeSync(fd);if(!ok)unlinkSync(name);}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  let pem,plain;
  try{
    const [sealed,secret,hash,target]=process.argv.slice(2);
    if(process.argv.length!==6)throw Error('Expected sealed file, key file, receipt SHA, and new tmpfs destination');
    pem=file(secret,4096);
    plain=openEnvelope(file(sealed,limit),pem,hash);
    writeTmpfs(target,plain);
    console.log('PASS authenticated envelope decrypted to a private tmpfs file');
  }catch{console.error('Cannot safely open final transfer');process.exitCode=1;}
  finally{pem?.fill(0);plain?.fill(0);}
}
