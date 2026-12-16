/** Verify and encrypt a consistent live SQLite backup in memory; never archive plaintext. */
import {DatabaseSync} from 'node:sqlite';
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,statSync,statfsSync,mkdtempSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
const home=homedir();
const base=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const receipt=process.argv[2];
if(!/^[a-f0-9]{64}$/.test(receipt??'')||process.argv.length!==3)throw Error('Expected active production restore receipt');
const state=join(base,'final','verified-restore',receipt);
const db=join(state,'app.db');
const mode=(file)=>{const s=statSync(file);if(!s.isFile()||(s.mode&0o077)!==0)throw Error('Private input required');return s;};
if(readFileSync(join(state,'receipt.sha256'),'utf8').trim()!==receipt)throw Error('Wrong active restore');
mode(join(state,'production-writes.enabled'));
mode(db);
const keyFile=join(home,'hassoun-backup-keys','d1-snapshot.key');
if(mode(keyFile).size!==32)throw Error('Wrong escrowed backup key length');
const folder=join(base,'final','production-backups');
const s=statSync(folder);
if(!s.isDirectory()||(s.mode&0o077)!==0)throw Error('Private backups folder required');
if(statfsSync('/dev/shm').type!==0x01021994)throw Error('Backup workspace must be tmpfs');
const tmp=mkdtempSync('/dev/shm/hassoun-live-backup.');
const snap=join(tmp,'snapshot.sqlite3'), restored=join(tmp,'verified.sqlite3');
const sha=b=>createHash('sha256').update(b).digest('hex');
function verify(path){
 const copy=new DatabaseSync(path,{readOnly:true});
 try{
   const tables=copy.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().length;
   if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||copy.prepare('PRAGMA foreign_key_check').get()||tables<60)throw Error('Backup integrity check failed');
   return tables;
 }finally{copy.close();}
}
let bytes,key,plain;
try{
 const handle=new DatabaseSync(db,{readOnly:true});
 try{handle.exec('PRAGMA busy_timeout=3000');handle.prepare('VACUUM INTO ?').run(snap);}
 finally{handle.close();}
 const before=verify(snap);
 bytes=readFileSync(snap);
 if(bytes.length<2048||bytes.length>64*1024*1024)throw Error('Unexpected live backup size');
 key=readFileSync(keyFile);
 const iv=randomBytes(12), enc=createCipheriv('aes-256-gcm',key,iv);
 const payload=Buffer.concat([enc.update(bytes),enc.final()]);
 const archive=Buffer.concat([iv,enc.getAuthTag(),payload]);
 const dec=createDecipheriv('aes-256-gcm',key,archive.subarray(0,12));dec.setAuthTag(archive.subarray(12,28));
 plain=Buffer.concat([dec.update(archive.subarray(28)),dec.final()]);
 if(sha(plain)!==sha(bytes))throw Error('Backup encrypted restore does not match');
 writeFileSync(restored,plain,{flag:'wx',mode:0o600});
 if(verify(restored)!==before)throw Error('Backup restored schema count differs');
 const path=join(folder,'hassoun-live-'+new Date().toISOString().replaceAll(':','-')+'.sqlite3.aes256gcm');
 writeFileSync(path,archive,{flag:'wx',mode:0o600,flush:true});
 console.log('PASS live SQLite backup encrypted and restored in memory; tables='+before);
 console.log('BACKUP_FILE',path);
 console.log('BACKUP_SHA256',sha(archive));
}finally{bytes?.fill(0);key?.fill(0);plain?.fill(0);rmSync(tmp,{recursive:true,force:true});}
