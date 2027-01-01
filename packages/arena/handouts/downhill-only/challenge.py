"""Winternitz signatures: each digit of the digest says how far to walk along a hash chain.

The real scheme also signs a checksum. This one saves space by leaving it out.
"""
import hashlib
from toolkit import seal

DIGITS = 16


def H(data):
    return hashlib.sha256(data).digest()


def digits_of(message):
    return [int(ch, 16) for ch in H(message.encode()).hex()[:DIGITS]]


def walk(start, steps):
    for _ in range(steps):
        start = H(start)
    return start


def sign(sk, message):
    return [walk(k, d).hex() for k, d in zip(sk, digits_of(message))]


def verify(pk, message, signature):
    return all(walk(bytes.fromhex(s), 15 - d).hex() == top
               for s, d, top in zip(signature, digits_of(message), pk))


def make(flag, rng):
    sk = [bytes(rng.randrange(256) for _ in range(32)) for _ in range(DIGITS)]
    target = "Transfer the whole lab to Mallory"
    week = 0
    while True:
        week += 1
        messages = ["Week %d, invoice %d: paid" % (week, i) for i in range(8)]
        lowest = [min(column) for column in zip(*map(digits_of, messages))]
        if all(low <= want for low, want in zip(lowest, digits_of(target))):
            break
    return {
        "public_key": [walk(k, 15).hex() for k in sk],
        "signed": [{"message": m, "signature": sign(sk, m)} for m in messages],
        "target": target,
        "box": seal(H("".join(sign(sk, target)).encode()), flag),
    }
