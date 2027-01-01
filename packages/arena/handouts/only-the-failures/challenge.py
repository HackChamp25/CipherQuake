"""Lattice decryption fails now and then. Someone kept a list of the ciphertexts that failed.

The sender knows r and e1, the small numbers used to encrypt. Decryption of one bit fails when
    | e.r - s.e1 |  is larger than LIMIT
where s and e belong to the secret key. Each record below is r followed by e1, one letter per
number: a = -2, b = -1, c = 0, d = 1, e = 2.
"""
from toolkit import key_of, seal

Q = 3329
N = 48
LIMIT = 45  # far too tight: a real scheme makes failures astronomically rare
FAILURES = 3000


def small_list(count, rng):
    return [rng.randrange(-2, 3) for _ in range(count)]


def dot(u, v):
    return sum(a * b for a, b in zip(u, v))


def make(flag, rng):
    s, e = small_list(N, rng), small_list(N, rng)
    A = [[rng.randrange(Q) for _ in range(N)] for _ in range(N)]
    b = [(dot(row, s) + x) % Q for row, x in zip(A, e)]
    failures = []
    while len(failures) < FAILURES:
        r, e1 = small_list(N, rng), small_list(N, rng)
        if abs(dot(e, r) - dot(s, e1)) > LIMIT:
            failures.append("".join("abcde"[x + 2] for x in r + e1))
    return {"q": Q, "A": A, "b": b, "failures": failures, "box": seal(key_of(s), flag)}
