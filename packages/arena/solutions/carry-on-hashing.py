from math import isqrt
from common import load, source
from toolkit import is_prime, unseal

d, ch = load("carry-on-hashing"), source("carry-on-hashing")


def cube_root(n):
    low, high = 0, n
    while low < high:
        middle = (low + high + 1) // 2
        low, high = (middle, high) if middle ** 3 <= n else (low, middle - 1)
    return low


primes = [p for p in range(2, 312) if is_prime(p)]
K = [cube_root(p << 96) & 0xffffffff for p in primes]  # SHA-256's constants
START = [isqrt(p << 64) & 0xffffffff for p in primes[:8]]


def compress(state, block):
    """One round of SHA-256 over 64 bytes, from any starting state."""
    def turn(x, n):
        return (x >> n | x << 32 - n) & 0xffffffff
    w = [int.from_bytes(block[i:i + 4], "big") for i in range(0, 64, 4)]
    for i in range(16, 64):
        s0 = turn(w[i - 15], 7) ^ turn(w[i - 15], 18) ^ w[i - 15] >> 3
        s1 = turn(w[i - 2], 17) ^ turn(w[i - 2], 19) ^ w[i - 2] >> 10
        w.append((w[i - 16] + s0 + w[i - 7] + s1) & 0xffffffff)
    a, b, c, e, f, g, h, i_ = state
    for i in range(64):
        t1 = i_ + (turn(f, 6) ^ turn(f, 11) ^ turn(f, 25)) + (f & g ^ ~f & h) + K[i] + w[i]
        t2 = (turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + (a & b ^ a & c ^ b & c)
        a, b, c, e, f, g, h, i_ = (t1 + t2) & 0xffffffff, a, b, c, (e + t1) & 0xffffffff, f, g, h
    return [(x + y) & 0xffffffff for x, y in zip(state, (a, b, c, e, f, g, h, i_))]


def finish(state, data, already):
    """Hash `data` from a state that has already taken in `already` bytes."""
    data += ch.padding(already + len(data))
    for i in range(0, len(data), 64):
        state = compress(state, data[i:i + 64])
    return b"".join(x.to_bytes(4, "big") for x in state)


assert finish(START, b"abc", 0) == ch.hashlib.sha256(b"abc").digest()
value = bytes.fromhex(d["check"])
state = [int.from_bytes(value[i:i + 4], "big") for i in range(0, 32, 4)]
already = ch.SECRET_LENGTH + len(ch.forged_message()) - len(ch.EXTRA)
print(unseal(finish(state, ch.EXTRA, already), d["box"]))
