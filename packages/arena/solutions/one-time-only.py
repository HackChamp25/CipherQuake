from common import load, source
from toolkit import unseal

d, ch = load("one-time-only"), source("one-time-only")
known = {}
for entry in d["signed"]:
    for i, (bit, part) in enumerate(zip(ch.bits_of(entry["message"]), entry["signature"])):
        known[i, bit] = part
forged = [known[i, bit] for i, bit in enumerate(ch.bits_of(d["target"]))]
assert ch.verify(d["public_key"], d["target"], forged)
print(unseal(ch.H("".join(forged).encode()), d["box"]))
