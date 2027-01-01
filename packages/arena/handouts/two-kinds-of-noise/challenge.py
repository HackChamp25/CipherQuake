"""Learning with errors, where each error is 0 or 1. The server hands out plenty of samples.

The secret is not small. It is uniform modulo q.
"""
from toolkit import key_of, seal

Q = 3329
N = 20
COUNT = 260


def make(flag, rng):
    s = [rng.randrange(Q) for _ in range(N)]
    A = [[rng.randrange(Q) for _ in range(N)] for _ in range(COUNT)]
    b = [(sum(x * y for x, y in zip(row, s)) + rng.randrange(2)) % Q for row in A]
    return {"q": Q, "A": A, "b": b, "box": seal(key_of(s), flag)}
