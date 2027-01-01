"""RSA where somebody picked the second prime by walking on from the first."""
from toolkit import is_prime


def next_prime(x):
    x += 1
    while not is_prime(x):
        x += 1
    return x


def make(flag, rng):
    e = 65537
    while True:
        p = next_prime(rng.randrange(2 ** 255, 2 ** 256))
        q = next_prime(p + rng.randrange(2 ** 100))
        if (p - 1) % e and (q - 1) % e:
            break
    n = p * q
    return {"n": n, "e": e, "ciphertext": pow(int.from_bytes(flag.encode(), "big"), e, n)}
