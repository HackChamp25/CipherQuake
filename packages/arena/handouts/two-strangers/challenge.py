"""Diffie-Hellman key agreement with a prime you can count up to."""
from toolkit import is_prime, key_of, seal


def make(flag, rng):
    p = 2 ** 23 + rng.randrange(2 ** 22)
    while not (is_prime(p) and is_prime(p // 2)):
        p += 1
    g = 2
    while pow(g, p // 2, p) == 1:
        g += 1
    alice, bob = rng.randrange(2 ** 22, p - 1), rng.randrange(2 ** 22, p - 1)
    shared = pow(pow(g, alice, p), bob, p)
    return {
        "p": p, "g": g,
        "alice_sends": pow(g, alice, p),
        "bob_sends": pow(g, bob, p),
        "box": seal(key_of(shared), flag),  # open with unseal(key_of(shared), box)
    }
