from common import load
from toolkit import key_of, unseal

d = load("hidden-mirror")
pivots = {}  # leading bit -> equation
for y in d["readings"]:
    for bit in sorted(pivots, reverse=True):
        if y >> bit & 1:
            y ^= pivots[bit]
    if y:
        pivots[y.bit_length() - 1] = y
free = [i for i in range(d["bits"]) if i not in pivots]
assert len(free) == 1
s = 1 << free[0]
for bit in sorted(pivots):  # lowest first, so everything to the right is already known
    if bin(pivots[bit] & s).count("1") % 2:
        s |= 1 << bit
print(unseal(key_of(s), d["box"]))
