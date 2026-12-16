import assert from 'node:assert/strict';
import { backup } from 'node:sqlite';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openLocalDatabase } from './claim-replay-fixture-db.mjs';
import app from './handoff-worker.mjs';

// Uses the pinned Worker scheduled handler. No source data, real tokens, or network.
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
  const rollback = await snapshot(v2.db,'rollback.db');
  const reverted = gate(rollback.binding); reverted.start();
  assert.equal(await target.tick(at(20,1)),false);
  await reverted.tick(at(20,1));
  assert.equal(delivered('push',event('asr')),1);
  assert.equal(delivered('email','handoff-second'),1);
  queue(rollback.db,'handoff-third');
  await reverted.tick(at(22));
  await reverted.stop();
  assert.equal(delivered('push',event('maghrib')),1);
  assert.equal(delivered('email','handoff-third'),1);
  assert.equal(count(rollback.db,"SELECT count(*) n FROM email_outbox WHERE status='sent' AND attempts=1"),3);
  assert.equal(count(rollback.db,"SELECT count(*) n FROM deliveries WHERE status='sent'"),3);
  console.log('PASS rollback carries target delivery records; three pushes and three emails logged exactly once in mocks');
  const ambiguous = await snapshot(rollback.db,'ambiguous.db');
  ambiguous.db.prepare("INSERT INTO deliveries(event_id,subscription_id,status,created_at) SELECT ?,id,'pending',datetime('now','-2 days') FROM subscriptions LIMIT 1").run(event('isha'));
  ambiguous.db.prepare("INSERT INTO email_outbox(recipient_email,kind,idempotency_key,status,attempts,updated_at) VALUES('safer-test@example.invalid','manage','handoff-ambiguous','sending',1,datetime('now','-2 days'))").run();
  queue(ambiguous.db,'handoff-new-while-ambiguous');
  const receiver=gate(ambiguous.binding); receiver.start();
  await Promise.all([receiver.tick(at(24)),receiver.tick(at(24,1))]);
  await receiver.stop();
  assert.equal(delivered('push',event('isha')),0);
  assert.equal(delivered('email','handoff-ambiguous'),0);
  assert.equal(delivered('email','handoff-new-while-ambiguous'),1);
  assert.equal(count(ambiguous.db,"SELECT count(*) n FROM deliveries WHERE status='pending'"),1);
  assert.equal(count(ambiguous.db,"SELECT count(*) n FROM email_outbox WHERE status='sending'"),1);
  console.log('PASS stale unresolved claims stay preserved and are not replayed; a new reminder sends once in mocks');

} finally {
  for (const db of databases.reverse()) db.close();
  await rm(tmp,{recursive:true,force:true});
}
