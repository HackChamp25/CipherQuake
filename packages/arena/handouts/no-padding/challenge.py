"""RSA with a sensible modulus, a tiny exponent and nothing added to the message."""
from toolkit import is_prime


def prime(bits, rng):
    while True:
        p = rng.randrange(3 * 2 ** (bits - 2), 2 ** bits) | 1
        if is_prime(p) and p % 3 == 2:
            return p


def make(flag, rng):
    n = prime(256, rng) * prime(256, rng)
    m = int.from_bytes(flag.encode(), "big")
    return {"n": n, "e": 3, "ciphertext": pow(m, 3, n)}
