"""A hybrid key exchange. The final key mixes two secrets, so you must break both.

The classical half uses a group that is too small. The lattice half is a fair size for this
Arena, but a memory dump caught part of its secret before the power went.
"""
from toolkit import is_prime, key_of, seal

Q = 3329
N = 44
KNOWN = 28


def make(flag, rng):
    # Classical lock: p = 2 * order + 1, and g generates the subgroup of that order.
    order = rng.randrange(2 ** 37, 2 ** 38) | 1
    while not (is_prime(order) and is_prime(2 * order + 1)):
        order += 2
    p, g = 2 * order + 1, 4
    alice, bob = rng.randrange(order), rng.randrange(order)
    classical = pow(g, alice * bob, p)

    # Lattice lock.
    s = [rng.randrange(-2, 3) for _ in range(N)]
    A = [[rng.randrange(Q) for _ in range(N)] for _ in range(N)]
    b = [(sum(x * y for x, y in zip(row, s)) + rng.randrange(-2, 3)) % Q for row in A]
    dump = {str(i): s[i] for i in sorted(rng.sample(range(N), KNOWN))}

    return {"p": p, "g": g, "alice_sends": pow(g, alice, p), "bob_sends": pow(g, bob, p),
            "q": Q, "A": A, "b": b, "memory_dump": dump,
            "box": seal(key_of([classical, s]), flag)}
