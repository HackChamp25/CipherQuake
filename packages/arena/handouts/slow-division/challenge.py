"""A toy lattice decryption that divides by q. On this processor, big numbers divide slowly.

The clock is simulated: 10 cycles per division, 2 more per bit of the number divided, plus noise.
"""
from toolkit import key_of, ring_mul, seal

Q = 3329
N = 32
REPEATS = 200


def decrypt_cycles(s, u, v, rng):
    """Time taken to turn each noisy coefficient into a message bit."""
    noisy = [(a - b) % Q for a, b in zip(v, ring_mul(u, s, Q))]
    cycles = 0
    for x in noisy:
        numerator = 2 * x + Q // 2
        _bit = (numerator // Q) & 1  # the slow line
        cycles += 10 + 2 * numerator.bit_length()
    return cycles + rng.gauss(0, 2.5)


def make(flag, rng):
    a = [rng.randrange(Q) for _ in range(N)]
    s = [rng.randrange(-2, 3) for _ in range(N)]
    t = [(x + rng.randrange(-2, 3)) % Q for x in ring_mul(a, s, Q)]
    u = [100] + [0] * (N - 1)  # a constant, so u * s is just 100 * s
    queries = []
    for position in range(N):
        for value in (866, 1066, 1166, 1266, 1366, 1566):
            v = [0] * N
            v[position] = value
            queries.append({"position": position, "value": value,
                            "cycles": [round(decrypt_cycles(s, u, v, rng)) for _ in range(REPEATS)]})
    return {"q": Q, "a": a, "t": t, "u": u, "queries": queries, "box": seal(key_of(s), flag)}
