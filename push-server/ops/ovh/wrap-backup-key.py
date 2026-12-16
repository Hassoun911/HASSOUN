#!/usr/bin/env python3
"""Wrap only the existing backup key using a separately saved password-manager phrase."""
import base64, getpass, json, os, stat, sys, warnings
from hashlib import scrypt
from secrets import compare_digest, token_bytes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

AAD = b"hassoun-d1-recovery-envelope-v1"
def derive(phrase, salt):
    return scrypt(phrase.encode("utf-8"), salt=salt, n=2**17, r=8, p=1,
                  maxmem=256*1024*1024, dklen=32)
def masked(prompt):
    if not sys.stdin.isatty():
        raise RuntimeError("Requires an interactive terminal")
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        return getpass.getpass(prompt)
def pack(raw, phrase):
    salt, nonce = token_bytes(16), token_bytes(12)
    cipher = AESGCM(derive(phrase, salt)).encrypt(nonce, raw, AAD)
    return {"version":1, **{key:base64.b64encode(value).decode("ascii")
        for key,value in (("salt",salt),("nonce",nonce),("ciphertext",cipher))}}
def open_pack(doc, phrase):
    if set(doc) != {"version","salt","nonce","ciphertext"} or doc["version"] != 1:
        raise ValueError("Unexpected recovery envelope format")
    salt, nonce, cipher = [base64.b64decode(doc[k], validate=True)
                          for k in ("salt","nonce","ciphertext")]
    if len(salt) != 16 or len(nonce) != 12 or not 17 <= len(cipher) <= 528:
        raise ValueError("Invalid recovery envelope")
    return AESGCM(derive(phrase, salt)).decrypt(nonce, cipher, AAD)
def exclusive_write(path, payload):
    with os.fdopen(os.open(path, os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW, 0o600), "wb") as f:
        f.write(payload)
        f.flush()
        os.fsync(f.fileno())
def read_original(path):
    with os.fdopen(os.open(path, os.O_RDONLY|os.O_NOFOLLOW), "rb") as f:
        st = os.fstat(f.fileno())
        if not stat.S_ISREG(st.st_mode) or st.st_mode & 0o077 or not 1 <= st.st_size <= 512:
            raise ValueError("Expected small private key file")
        return f.read()
def main():
    import argparse
    from pathlib import Path
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["wrap","verify","recover"])
    parser.add_argument("source")
    parser.add_argument("output", nargs="?")
    a=parser.parse_args()
    if (a.action != "verify") != bool(a.output):
        parser.error("Specify output for wrap/recover only")
    if a.action=="wrap":
        raw=read_original(a.source)
        phrase=masked("New backup recovery phrase (hidden): ")
        again=masked("Confirm recovery phrase (hidden): ")
        if len(phrase)<24 or len(again)<24:
            print("Retry: at least 24 characters are required in both entries.",file=sys.stderr)
            return 2
        if not compare_digest(phrase.encode(), again.encode()):
            print("Retry: the two entries did not match.",file=sys.stderr)
            return 2
        doc=pack(raw,phrase)
        if not compare_digest(open_pack(doc,again),raw):
            raise RuntimeError("Self-test failed")
        exclusive_write(a.output,(json.dumps(doc)+"\n").encode())
        print("RECOVERY_ENVELOPE_WRAPPED_AND_VERIFIED")
    else:
        p = Path(a.source)
        if p.stat().st_size>4096:
            raise ValueError("Invalid recovery envelope size")
        raw=open_pack(json.loads(p.read_bytes()),masked("Backup recovery phrase (hidden): "))
        if a.action=="recover":
            exclusive_write(a.output,raw)
        print("RECOVERY_ENVELOPE_AUTHENTICATED")
if __name__=="__main__":
    try:
        sys.exit(main())
    except Exception:
        print("Recovery setup failed before the key could be saved; no secret was printed.",file=sys.stderr)
        sys.exit(1)
