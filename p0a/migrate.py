"""Offline draft, never imported by web. No connection defaults, CLI or rollback."""
from hashlib import sha256
from pathlib import Path


def apply(conn, folder: Path, expected: str):
    sql=(folder/'001.sql').read_bytes()
    if sha256(sql).hexdigest()!=expected or (folder/'001.sha256').read_text().strip()!=expected:
        raise ValueError('migration drift')
    with conn.transaction():
        conn.execute('SET LOCAL search_path=pg_catalog,pg_temp')
        conn.execute("SELECT pg_advisory_xact_lock(743825,1)")
        conn.execute('CREATE SCHEMA IF NOT EXISTS release_history')
        conn.execute('REVOKE ALL ON SCHEMA release_history FROM PUBLIC')
        conn.execute('CREATE TABLE IF NOT EXISTS release_history.applied(version integer PRIMARY KEY, checksum text NOT NULL)')
        rows=conn.execute('SELECT * FROM release_history.applied').fetchall()
        if rows:
            if rows!=[(1,expected)]: raise ValueError('history drift')
            return False
        conn.execute(sql.decode())
        conn.execute('INSERT INTO release_history.applied VALUES (1,%s)',(expected,))
        return True
