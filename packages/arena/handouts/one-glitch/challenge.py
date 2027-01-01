"""RSA signing with the usual speed trick: work modulo p and q separately, then combine.

A voltage dip flipped one bit in one half of one signature. The signer never checked its work.
"""
import hashlib
from toolkit import is_prime


def prime(rng):
    while True:
        p = rng.randrange(3 * 2 ** 254, 2 ** 256) | 1
        if is_prime(p) and (p - 1) % 65537:
            return p


def number(message):
    return int.from_bytes(hashlib.sha256(message.encode()).digest(), "big")


def sign(message, p, q, e, flip=0):
    m = number(message)
    half_p = pow(m, pow(e, -1, p - 1), p) ^ flip  # the glitch lands here
    half_q = pow(m, pow(e, -1, q - 1), q)
    return half_q + q * ((half_p - half_q) * pow(q, -1, p) % p)


def make(flag, rng):
    p, q, e = prime(rng), prime(rng), 65537
    glitch = rng.randrange(12)
    log = []
    for i in range(12):
        message = "Meter %d reads %d" % (i, rng.randrange(1000, 9999))
        flip = 1 << rng.randrange(200) if i == glitch else 0
        log.append({"message": message, "signature": sign(message, p, q, e, flip)})
    return {"n": p * q, "e": e, "log": log, "ciphertext": pow(int.from_bytes(flag.encode(), "big"), e, p * q)}
