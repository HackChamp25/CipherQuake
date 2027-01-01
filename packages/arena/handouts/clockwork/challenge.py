"""Each character is multiplied by a, moved by b, and wrapped around a clock with 257 hours."""


def make(flag, rng):
    a, b = rng.randrange(2, 257), rng.randrange(257)
    return {"clock": 257, "ciphertext": [(a * ch + b) % 257 for ch in flag.encode()]}
    # a and b are secret. But you know how every flag begins.
