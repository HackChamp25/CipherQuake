"""RSA with primes small enough to find."""
from toolkit import is_prime


def prime(bits, rng):
    while True:
        p = rng.randrange(2 ** (bits - 1), 2 ** bits) | 1
        if is_prime(p) and (p - 1) % 65537:
            return p


def make(flag, rng):
    e = 65537
    p, q = prime(20, rng), prime(20, rng)
    n = p * q
    data = flag.encode()
    blocks = [int.from_bytes(data[i:i + 4], "big") for i in range(0, len(data), 4)]
    return {"n": n, "e": e, "blocks": [pow(m, e, n) for m in blocks]}
