"""The quantum half of Shor's algorithm has already run. The rest is up to you.

No quantum computer was used. We know the factors, so we can work out the period and
draw readings a noiseless machine would give. Three readings are junk, as from a real one.
"""
from math import gcd
from toolkit import is_prime

READOUT_BITS = 512


def safe_prime(bits, rng):
    while True:
        half = rng.randrange(2 ** (bits - 2), 2 ** (bits - 1)) | 1
        if is_prime(half) and is_prime(2 * half + 1):
            return 2 * half + 1


def make(flag, rng):
    p, q = safe_prime(128, rng), safe_prime(128, rng)
    n, e = p * q, 65537
    top = (p - 1) * (q - 1) // 2
    while True:
        a = rng.randrange(2, n)
        if gcd(a, n) != 1:
            continue
        period = top
        for f in (2, p // 2, q // 2):
            if pow(a, period // f, n) == 1:
                period //= f
        if period == top and pow(a, period // 2, n) != n - 1:
            break
    size = 2 ** READOUT_BITS
    readings = [(rng.randrange(period) * size + period // 2) // period for _ in range(6)]
    readings += [rng.randrange(size) for _ in range(3)]
    rng.shuffle(readings)
    data = flag.encode()
    return {"n": n, "e": e, "a": a, "readout_bits": READOUT_BITS, "readings": readings,
            "ciphertext": pow(int.from_bytes(data, "big"), e, n)}
