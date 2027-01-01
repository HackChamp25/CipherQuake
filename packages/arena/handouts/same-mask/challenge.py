"""A toy lattice signature in the style of ML-DSA: z = y + c * s, where y must be fresh."""
import hashlib
from toolkit import centered, key_of, ring_mul, seal

Q = 40961
N = 32
TAU = 6


def challenge(w, message):
    """A sparse polynomial with six coefficients of +1 or -1, decided by a hash."""
    c, counter = [0] * N, 0
    while sum(map(abs, c)) < TAU:
        h = hashlib.sha256(("%s|%s|%d" % (w, message, counter)).encode()).digest()
        if c[h[0] % N] == 0:
            c[h[0] % N] = 1 if h[1] & 1 else -1
        counter += 1
    return c


def make(flag, rng):
    a = [rng.randrange(Q) for _ in range(N)]
    s = [rng.randrange(-2, 3) for _ in range(N)]
    e = [rng.randrange(-2, 3) for _ in range(N)]
    t = [(x + y) % Q for x, y in zip(ring_mul(a, s, Q), e)]
    y = [rng.randrange(-2048, 2049) for _ in range(N)]  # made once, outside the loop
    signatures = []
    for message in ("Pump 1 on", "Pump 2 off"):
        c = challenge(ring_mul(a, y, Q), message)
        z = [centered(u + v, Q) for u, v in zip(y, ring_mul(c, s, Q))]
        signatures.append({"message": message, "c": c, "z": z})
    return {"q": Q, "a": a, "t": t, "signatures": signatures, "box": seal(key_of(s), flag)}
