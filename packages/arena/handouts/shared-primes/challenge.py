"""Forty devices made RSA keys on first boot, before they had gathered enough randomness."""
from toolkit import is_prime


def prime(rng):
    while True:
        p = rng.randrange(2 ** 255, 2 ** 256) | 1
        if is_prime(p) and (p - 1) % 65537:
            return p


def make(flag, rng):
    e = 65537
    primes = [prime(rng) for _ in range(79)]
    primes.append(primes[0])  # two devices were in the same state for a moment
    first, last = primes[0], primes[-1]
    rest = primes[1:-1]
    rng.shuffle(rest)
    moduli = [first * rest[0], last * rest[1]] + [rest[i] * rest[i + 1] for i in range(2, 78, 2)]
    message = int.from_bytes(flag.encode(), "big")
    target = moduli[0]
    rng.shuffle(moduli)
    return {"e": e, "moduli": moduli, "device": moduli.index(target), "ciphertext": pow(message, e, target)}
