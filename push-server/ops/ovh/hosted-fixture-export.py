import os
from pathlib import Path
import re
import sqlite3
import sys

src,out=map(Path,sys.argv[1:])
os.umask(0o077)
with sqlite3.connect(src) as db:
    if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='reverse_fixture'").fetchone():
        raise RuntimeError('Only the synthetic rehearsal database may be exported')
    tables, rows, sequences, post = [], {}, [], []
    for line in db.iterdump():
        if line in ('BEGIN TRANSACTION;','COMMIT;'): continue
        if line.startswith(('CREATE TABLE','CREATE VIRTUAL TABLE')):
            tables.append(line)
        elif re.match(r'(DELETE FROM|INSERT INTO) "?sqlite_sequence"?[ (;]',line):
            sequences.append(line)
        elif line.startswith('INSERT INTO'):
            match=re.match(r'INSERT INTO "((?:[^"]|"")+)"',line)
            if not match: raise RuntimeError('Could not parse fixture table')
            rows.setdefault(match[1].replace('""','"'),[]).append(line)
        else:
            post.append(line)
    parents={}
    for table in rows:
        quoted='"'+table.replace('"','""')+'"'
        parents[table]={edge[2] for edge in db.execute('PRAGMA foreign_key_list('+quoted+')') if edge[2] in rows}
    ordered=[]
    while parents:
        ready=sorted(t for t,p in parents.items() if not p)
        if not ready: raise RuntimeError('Cyclic row dependency requires a separate migration plan')
        for t in ready:
            ordered.extend(rows[t])
            del parents[t]
        for deps in parents.values(): deps.difference_update(ready)
    out.write_text('PRAGMA defer_foreign_keys=ON;\n'+'\n'.join(tables+ordered+sequences+post)+'\n',encoding='utf-8')
