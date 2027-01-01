"""Power traces from a masked chip. No single measurement depends on the key.

Simulated: for each key byte the chip draws a fresh random mask, handles the mask, and later
handles TABLE[plaintext ^ key] ^ mask. Each step leaks its number of 1 bits, plus noise.
"""
import random
from toolkit import key_of, seal

BYTES = 8
TRACES = 2500
TABLE = list(range(256))
random.Random("masked-ball").shuffle(TABLE)  # a fixed, public scramble


def ones(x):
    return bin(x).count("1")


def make(flag, rng):
    key = [rng.randrange(256) for _ in range(BYTES)]
    records = []
    for _ in range(TRACES):
        plaintext = [rng.randrange(256) for _ in range(BYTES)]
        masks = [rng.randrange(256) for _ in range(BYTES)]
        power = [ones(m) for m in masks]
        power += [ones(TABLE[x ^ k] ^ m) for x, k, m in zip(plaintext, key, masks)]
        records.append({"plaintext": bytes(plaintext).hex(), "power": [round(v + rng.gauss(0, 1), 1) for v in power]})
    return {"table": TABLE, "records": records, "box": seal(key_of(key), flag)}
