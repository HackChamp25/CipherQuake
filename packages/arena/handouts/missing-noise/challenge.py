"""Lattice cryptography hides a secret behind equations that are slightly wrong.

Somebody forgot the "slightly wrong" part.
"""
from toolkit import key_of, seal

Q = 3329
N = 32


def make(flag, rng):
    s = [rng.randrange(Q) for _ in range(N)]
    A = [[rng.randrange(Q) for _ in range(N)] for _ in range(N + 8)]
    b = [sum(x * y for x, y in zip(row, s)) % Q for row in A]  # + noise goes here
    return {"q": Q, "A": A, "b": b, "box": seal(key_of(s), flag)}
