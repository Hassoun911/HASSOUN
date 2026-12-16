import assert from 'node:assert/strict';
import { backup } from 'node:sqlite';
import { mkdtemp, readdir, readFile, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openLocalDatabase } from './sqlite-d1.mjs';
import app from './worker.compiled.mjs';

// Uses the pinned Worker scheduled handler. No source data, real tokens, or network.
const [mode,path]=process.argv.slice(2);
assert.ok(['seed','replay'].includes(mode)&&path);
const day = '2026-12-15';
const schedule = 'https://fixture.example.invalid/schedule.json';
const expo = 'https://exp.host/--/api/v2/push/send';
const resend = 'https://api.resend.com/emails';
const record = [];
function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; }
const firstExpo = deferred(), accepted = deferred();
const delivered = (kind, key) => record.filter(r => r.kind === kind && r.key === key).length;
globalThis.fetch = async (input, opts) => {
  const url = String(input.url ?? input);
  if (url === schedule) return Response.json({ prayer_times: { [day]: { fajr: '06:00', dhuhr: '12:30', asr: '15:00', maghrib: '17:00', isha: '19:00' } } });
  if (url === expo) {
    const p = JSON.parse(opts.body);
    assert.equal(p.to, 'ExpoPushToken[synthetic-only]');
    record.push({ kind:'push', key:p.data.eventId });
    if (p.data.eventId === event('dhuhr')) { firstExpo.resolve(); await accepted.promise; }
    return Response.json({data:{id:'fake-ticket',status:'ok'}});
  }
  if (url === resend) {
    const p = JSON.parse(opts.body);
    assert.deepEqual(p.to, ['safer-test@example.invalid']);
    const key = new Headers(opts.headers).get('Idempotency-Key');
    assert.ok(key?.startsWith('handoff-'));
    record.push({kind:'email',key});
    return Response.json({id:'fake-message'});
  }
  throw new Error('Outbound network blocked: ' + url);
};
const tmp = await mkdtemp(join(tmpdir(), 'hassoun-scheduler-fixture-'));
const databases = [];
function open(name) { const d = openLocalDatabase(join(tmp, name)); databases.push(d.db); return d; }
const count = (db, sql) => db.prepare(sql).get().n;
const event = prayer => day + ':' + prayer + ':athan';
const at = (hour,minute=0) => Date.UTC(2026,11,15,hour,minute);

function gate(binding) {
  let enabled = false;
  const running = new Set();
  const env = { DB:binding, SCHEDULE_URL:schedule, EMAIL_FROM:'sender@example.invalid', RESEND_API_KEY:'fixture-only' };
  return { start() { enabled = true; }, async stop() { enabled = false; await Promise.all([...running]); },
    tick(scheduledTime) {
      if (!enabled) return Promise.resolve(false);
      const task = (async () => {
        const work = [];
        await app.scheduled({scheduledTime,cron:'* * * * *',noRetry(){}}, env,{waitUntil(p){work.push(p)}});
        await Promise.all(work);
        return true;
      })();
      running.add(task);
      task.then(() => running.delete(task), () => running.delete(task));
      return task;
    }
  };
}
function quiescent(db) {
  assert.equal(count(db,"SELECT count(*) n FROM deliveries WHERE status='pending'"), 0, 'in-flight push');
  assert.equal(count(db,"SELECT count(*) n FROM email_outbox WHERE status='sending'"), 0, 'in-flight email');
}
function queue(db,key) {
  db.prepare("INSERT INTO email_outbox(recipient_email,kind,idempotency_key) VALUES('safer-test@example.invalid','manage',?)").run(key);
}
async function snapshot(db,name) {
  quiescent(db);
  await backup(db, join(tmp,name));
  const next = open(name);
  assert.equal(next.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(next.db.prepare('PRAGMA foreign_key_check').all(),[]);
  return next;
}
try {
  if (mode==='replay') {
    await copyFile(path,join(tmp,'hosted-restored.db'));
    const restored=open('hosted-restored.db');
    quiescent(restored.db);
    assert.equal(count(restored.db,"SELECT count(*) n FROM deliveries WHERE status='sent'"),2);
    assert.equal(count(restored.db,"SELECT count(*) n FROM email_outbox WHERE status='sent' AND attempts=1"),2);
    assert.equal(restored.db.prepare("SELECT seq FROM sqlite_sequence WHERE name='reverse_fixture'").get().seq,77);
    const gateRestored=gate(restored.binding); gateRestored.start();
    await gateRestored.tick(at(20,1));
    assert.equal(record.length,0,'hosted rollback data lost a delivery claim');
    queue(restored.db,'handoff-third');
    await gateRestored.tick(at(22));
    await gateRestored.stop();
    assert.equal(delivered('push',event('maghrib')),1);
    assert.equal(delivered('email','handoff-third'),1);
    assert.equal(record.length,2);
    console.log('PASS hosted D1 export preserved both reminder ledgers; mock replay sent only new work');
  } else {
  const v1 = open('v1.db');
  for (const name of (await readdir('migrations')).sort()) if (name.endsWith('.sql')) v1.db.exec(await readFile('migrations/'+name,'utf8'));
  v1.db.exec("INSERT INTO subscriptions(installation_id,provider,platform,address,notify_twenty,notify_ten,notify_athan) VALUES ('fixture','expo','ios','ExpoPushToken[synthetic-only]',0,0,1)");
  queue(v1.db,'handoff-first');
  const stale = await snapshot(v1.db,'stale.db');
  const source = gate(v1.binding); source.start();
  const inFlight = source.tick(at(17,30));
  await Promise.race([firstExpo.promise, inFlight.then(() => {throw Error('Push did not run');})]);
  let drained = false;
  const stop = source.stop().then(() => { drained = true; });
  assert.equal(await source.tick(at(17,31)),false);
  assert.equal(drained,false);
  assert.throws(() => quiescent(v1.db),/in-flight push/);
  accepted.resolve();
  await stop;
  assert.equal(delivered('push',event('dhuhr')),1);
  assert.equal(delivered('email','handoff-first'),1);
  assert.equal(count(stale.db,'SELECT count(*) n FROM deliveries'),0);
  assert.equal(count(stale.db,"SELECT count(*) n FROM email_outbox WHERE status='pending'"),1);
  console.log('PASS source scheduler drains before snapshot; stale snapshot missing sent state');

  const v2 = await snapshot(v1.db,'v2.db');
  const target = gate(v2.binding); target.start();
  await Promise.all([target.tick(at(17,30)),target.tick(at(17,31))]);
  assert.equal(delivered('push',event('dhuhr')),1);
  assert.equal(delivered('email','handoff-first'),1);
  assert.equal(await source.tick(at(20)),false);
  queue(v2.db,'handoff-second');
  await Promise.all([target.tick(at(20)),target.tick(at(20,1))]);
  assert.equal(delivered('push',event('asr')),1);
  assert.equal(delivered('email','handoff-second'),1);
  console.log('PASS OVH replay skips old sends; parallel ticks claim each new delivery once');

  await target.stop();
  v2.db.exec("CREATE TABLE reverse_fixture(id INTEGER PRIMARY KEY AUTOINCREMENT, content TEXT, payload BLOB); INSERT INTO reverse_fixture VALUES (9,'عينة',X'00FF01'),(77,'removed',NULL); DELETE FROM reverse_fixture WHERE id=77;");
  quiescent(v2.db);
  await backup(v2.db,path);
  console.log('PASS synthetic rollback snapshot seeded');
  }

} finally {
  for (const db of databases.reverse()) db.close();
  await rm(tmp,{recursive:true,force:true});
}
