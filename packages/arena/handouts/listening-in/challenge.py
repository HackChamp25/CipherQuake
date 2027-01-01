"""Power traces from a chip multiplying a secret polynomial by known ones.

Simulated: each multiplication leaks the number of 1 bits in its result, plus noise.
"""
from toolkit import key_of, seal

Q = 3329
N = 32
ZETA = pow(3, (Q - 1) // (2 * N), Q)  # 3 generates the whole group mod 3329
PROLOGUE = [30, 0, 30, 30, 0, 30]
TRACES = 250


def ntt(poly):
    """Value of the polynomial at each odd power of ZETA. Multiplication becomes pointwise."""
    return [sum(c * pow(ZETA, (2 * i + 1) * j, Q) for j, c in enumerate(poly)) % Q for i in range(N)]


def trace(secret_hat, known_hat, rng):
    work = [bin(a * b % Q).count("1") for a, b in zip(secret_hat, known_hat)]
    before = rng.randrange(12)
    idle = [6] * before + PROLOGUE + work + [6] * (11 - before)
    return [round(x + rng.gauss(0, 1.5), 1) for x in idle]


def make(flag, rng):
    s = [rng.randrange(-2, 3) for _ in range(N)]
    secret_hat = ntt(s)
    records = []
    for _ in range(TRACES):
        known_hat = [rng.randrange(Q) for _ in range(N)]
        records.append({"known": known_hat, "power": trace(secret_hat, known_hat, rng)})
    return {"records": records, "box": seal(key_of(s), flag)}  # s, not ntt(s)
