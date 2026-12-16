import os
from pathlib import Path
import sqlite3
import sys
src,out=map(Path,sys.argv[1:])
os.umask(0o077)
with sqlite3.connect(src) as db:
    tables, rows, sequences, post = [], [], [], []
    for line in db.iterdump():
        if line in ('BEGIN TRANSACTION;','COMMIT;'): continue
        if line.startswith(('CREATE TABLE','CREATE VIRTUAL TABLE')): tables.append(line)
        elif line.startswith('INSERT INTO "sqlite_sequence"') or line.startswith('DELETE FROM "sqlite_sequence"'): sequences.append(line)
        elif line.startswith('INSERT INTO'): rows.append(line)
        else: post.append(line)
    out.write_text('PRAGMA defer_foreign_keys=ON;\n'+'\n'.join(tables+rows+sequences+post)+'\n',encoding='utf-8')
