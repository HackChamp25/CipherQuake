"""DSA in a toy group. Every nonce is fresh, random and secret. It is also a little short."""
import hashlib
from toolkit import is_prime, key_of, seal


def digest(message, q):
    return int.from_bytes(hashlib.sha256(message.encode()).digest(), "big") % q


def make(flag, rng):
    q = rng.randrange(2 ** 95, 2 ** 96) | 1
    while not is_prime(q):
        q += 2
    while True:
        p = q * (rng.randrange(2 ** 63, 2 ** 64) & ~1) + 1
        if is_prime(p):
            break
    g = pow(2, (p - 1) // q, p)
    x = rng.randrange(1, q)
    signatures = []
    for i in range(7):
        message = "Reading %d: normal" % i
        k = rng.getrandbits(64)  # q has 96 bits
        r = pow(g, k, p) % q
        s = pow(k, -1, q) * (digest(message, q) + x * r) % q
        signatures.append({"message": message, "r": r, "s": s})
    return {"p": p, "q": q, "g": g, "y": pow(g, x, p), "signatures": signatures,
            "box": seal(key_of(x), flag)}
