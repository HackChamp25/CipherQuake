"""Simon's problem: f(x) = f(x XOR s) for every x. Find s.

Each run of Simon's quantum algorithm gives a random y whose dot product with s is even.
We drew these from that exact distribution using the known s. No quantum computer was used.
"""
from toolkit import key_of, seal

BITS = 128


def make(flag, rng):
    s = rng.getrandbits(BITS) | 1
    readings = []
    while len(readings) < BITS + 12:
        y = rng.getrandbits(BITS)
        if bin(y & s).count("1") % 2 == 0:
            readings.append(y)
    return {"bits": BITS, "readings": readings, "box": seal(key_of(s), flag)}
