"""A lattice signature that never throws an attempt away.

Schemes like ML-DSA reject a response z when its size could say something about the secret,
and start again. This signer skips that step to save time. Every mask y here is fresh.
"""
from toolkit import key_of, ring_mul, seal

Q = 40961
N = 64
TAU = 6
GAMMA = 32
COUNT = 2500


def sparse(rng):
    c = [0] * N
    for i in rng.sample(range(N), TAU):
        c[i] = rng.choice((-1, 1))
    return c


def make(flag, rng):
    a = [rng.randrange(Q) for _ in range(N)]
    s = [rng.randrange(-2, 3) for _ in range(N)]
    t = [(x + rng.randrange(-2, 3)) % Q for x in ring_mul(a, s, Q)]
    signatures = []
    for _ in range(COUNT):
        c = sparse(rng)  # stands in for the hash of the message
        y = [rng.randrange(-GAMMA, GAMMA + 1) for _ in range(N)]
        cs = [x - Q if x > Q // 2 else x for x in ring_mul(c, s, Q)]
        z = [u + v for u, v in zip(y, cs)]
        # Missing: if max(abs(z)) is too large, try again with a new y.
        signatures.append({"c": {str(i): x for i, x in enumerate(c) if x}, "z": z})
    return {"q": Q, "a": a, "t": t, "signatures": signatures, "box": seal(key_of(s), flag)}
