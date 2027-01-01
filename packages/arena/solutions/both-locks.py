import importlib
from math import isqrt
from common import load
from toolkit import key_of, unseal

small_secret = importlib.import_module("first-reduction").small_secret
d = load("both-locks")

# Classical lock: baby steps, giant steps.
p, g = d["p"], d["g"]
order = (p - 1) // 2
width = isqrt(order) + 1
baby, value = {}, 1
for i in range(width):
    baby[value] = i
    value = value * g % p
leap, value, i = pow(g, -width, p), d["alice_sends"], 0
while value not in baby:
    value, i = value * leap % p, i + 1
classical = pow(d["bob_sends"], i * width + baby[value], p)

# Lattice lock: move the leaked numbers to the other side, and a small problem is left.
q, dump = d["q"], {int(k): v for k, v in d["memory_dump"].items()}
unknown = [j for j in range(len(d["A"][0])) if j not in dump]
rows = d["A"][:20]
b = [(y - sum(row[j] * v for j, v in dump.items())) % q for row, y in zip(rows, d["b"])]
rest = small_secret([[row[j] for j in unknown] for row in rows], b, q)
s = [dump[j] if j in dump else rest[unknown.index(j)] for j in range(len(d["A"][0]))]
print(unseal(key_of([classical, s]), d["box"]))
