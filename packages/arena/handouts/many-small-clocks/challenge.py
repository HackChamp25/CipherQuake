"""Diffie-Hellman with a 256-bit prime. Nobody checked what p - 1 is made of."""
from toolkit import is_prime, key_of, seal


def make(flag, rng):
    while True:
        factors = []
        size = 2
        while size < 2 ** 250:
            f = rng.randrange(2 ** 15, 2 ** 16) | 1
            if is_prime(f) and f not in factors:
                factors.append(f)
                size *= f
        p = size + 1
        if is_prime(p):
            break
    g = 2
    while any(pow(g, (p - 1) // f, p) == 1 for f in [2] + factors):
        g += 1
    alice, bob = rng.randrange(p - 1), rng.randrange(p - 1)
    return {"p": p, "g": g, "alice_sends": pow(g, alice, p), "bob_sends": pow(g, bob, p),
            "box": seal(key_of(pow(g, alice * bob, p)), flag)}
