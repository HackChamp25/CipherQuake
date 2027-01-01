"""Lattice equations from a faulty noise generator: four times out of five it returns zero.

When it does work, the noise is not small at all. It is uniform.
"""
from toolkit import key_of, seal

Q = 3329
N = 24
COUNT = 160


def make(flag, rng):
    s = [rng.randrange(Q) for _ in range(N)]
    A, b = [], []
    for _ in range(COUNT):
        row = [rng.randrange(Q) for _ in range(N)]
        noise = 0 if rng.random() < 0.8 else rng.randrange(1, Q)
        A.append(row)
        b.append((sum(x * y for x, y in zip(row, s)) + noise) % Q)
    return {"q": Q, "A": A, "b": b, "box": seal(key_of(s), flag)}
