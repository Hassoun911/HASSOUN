#!/usr/bin/env python3
"""Restore a private D1 SQL snapshot to a new file and check migration/rollback parity."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import stat
import sys

def qi(value):
    return '"' + value.replace('"', '""') + '"'

def private(path):
    st = path.stat()
    if not stat.S_ISREG(st.st_mode) or st.st_mode & 0o077:
        raise ValueError('Snapshot files must be regular files with mode 0600')

def connect(path):
    private(path)
    db = sqlite3.connect(path.resolve().as_uri()+'?mode=ro', uri=True)
    db.execute('PRAGMA query_only=ON')
    return db

def snapshot_digest(db):
    if db.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
        raise ValueError('Database integrity check failed')
    if db.execute('PRAGMA foreign_key_check').fetchone() is not None:
        raise ValueError('Database foreign-key check failed')
    schema = db.execute("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type,name").fetchall()
    sha = hashlib.sha256()
    def add(value):
        encoded=json.dumps(value,ensure_ascii=True,separators=(',',':'),default=lambda b:{'blob':b.hex()}).encode()
        sha.update(len(encoded).to_bytes(8,'big'))
        sha.update(encoded)
    add(schema)
    tables={n for t,n,_,_ in schema if t=='table'}
    required={'subscriptions','admin_users','deliveries','email_outbox','push_campaigns','email_campaigns'}
    if not required <= tables:
        raise ValueError('A required app or delivery ledger table is missing')
    for table in sorted(tables):
        add(table)
        cols=db.execute('PRAGMA table_xinfo('+qi(table)+')').fetchall()
        if not cols:
            raise ValueError('Could not read table columns')
        positions=[qi(c[1]) for c in cols if c[-1]!=1]
        order=','.join(k for c in positions for k in ('typeof('+c+')',c+' COLLATE BINARY'))
        for row in db.execute('SELECT '+','.join(positions)+' FROM '+qi(table)+' ORDER BY '+order):
            add(row)
    return sha.digest(),len(tables)

def assert_dispatch_drained(db, preserve_stale=False):
    timestamps={'deliveries':'created_at','email_outbox':'updated_at'}
    stale=0
    for table,status in [('deliveries','pending'),('email_outbox','sending'),('push_campaigns','sending'),('email_campaigns','sending')]:
        age=timestamps.get(table) if preserve_stale else None
        sql='SELECT COUNT(*) FROM '+qi(table)+' WHERE status=?'
        guard=''
        if age:
            d='datetime('+qi(age)+')'
            guard=" AND ("+d+" IS NULL OR "+d+">=datetime('now','-24 hours'))"
        if db.execute(sql+guard,(status,)).fetchone()[0]:
            raise ValueError('Delivery requires reconciliation before activation: '+table)

        if age:
            stale+=db.execute(sql,(status,)).fetchone()[0]
    return stale

def restore(source,target):
    private(source)
    if target.is_symlink() or target.exists():
        raise ValueError('Refusing to replace a database')
    if any(target.with_name(target.name+s).exists() for s in ('-wal','-shm','-journal')):
        raise ValueError('Remove unrelated sidecar files before restoring')
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
    os.close(fd)
    try:
        with sqlite3.connect(target) as db:
            db.execute('PRAGMA foreign_keys=OFF')
            def authorize(action,arg1,arg2,_schema,_trigger):
                if action in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH):
                    return sqlite3.SQLITE_DENY
                if action==sqlite3.SQLITE_PRAGMA and (arg1 or '').lower() not in ('defer_foreign_keys','foreign_keys','user_version'):
                    return sqlite3.SQLITE_DENY
                return sqlite3.SQLITE_OK
            db.set_authorizer(authorize)
            db.executescript(source.read_text(encoding='utf-8'))
            db.set_authorizer(None)
        with connect(target) as db:
            _,n=snapshot_digest(db)
            print(f'PASS private restore: integrity, foreign keys, {n} tables')
    except BaseException:
        target.unlink(missing_ok=True)
        raise

def main():
    p=argparse.ArgumentParser()
    subs=p.add_subparsers(dest='command',required=True)
    for name in ('restore','compare','drain','compare-preserve-stale'):
        sp=subs.add_parser(name)
        sp.add_argument('first',type=Path)
        if name!='drain': sp.add_argument('second',type=Path)
    args=p.parse_args()
    try:
        if args.command=='restore':
            restore(args.first,args.second)
        elif args.command in ('compare','compare-preserve-stale'):
            with connect(args.first) as before,connect(args.second) as after:
                a,b=snapshot_digest(before),snapshot_digest(after)
                if a!=b: raise ValueError('Database content differs; do not activate')
                if args.command=='compare-preserve-stale':
                    count=assert_dispatch_drained(before, preserve_stale=True)
                    if count!=assert_dispatch_drained(after, preserve_stale=True):
                        raise ValueError('Stale claim count differs after restore; do not activate')
                    print(f'PASS {count} old claims preserved exactly; separately verify provider and cron drain')
                print(f'PASS schema, row values, and sequences match for {a[1]} tables')
        else:
            with connect(args.first) as db:
                snapshot_digest(db)
                assert_dispatch_drained(db)
                print('PASS no in-flight claims in checked ledgers; separately verify provider and cron drain')
    except (ValueError,OSError,sqlite3.Error) as err:
        # SQLite and filesystem exceptions can reveal values; don't print their contents.
        print('BLOCKED: '+(str(err) if isinstance(err,ValueError) else type(err).__name__),file=sys.stderr)
        raise SystemExit(2)

if __name__=='__main__':
    main()
