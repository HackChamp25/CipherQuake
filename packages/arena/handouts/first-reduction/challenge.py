"""Learning with errors, with the errors present this time. The dimension is the mistake."""
from toolkit import key_of, seal

Q = 3329
N = 16
M = 20


def small(rng):
    return rng.randrange(-2, 3)


def make(flag, rng):
    s = [small(rng) for _ in range(N)]
    A = [[rng.randrange(Q) for _ in range(N)] for _ in range(M)]
    b = [(sum(x * y for x, y in zip(row, s)) + small(rng)) % Q for row in A]
    return {"q": Q, "A": A, "b": b, "box": seal(key_of(s), flag)}  # s as numbers from -2 to 2
