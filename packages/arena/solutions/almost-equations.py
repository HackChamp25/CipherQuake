from itertools import product
from common import load
from toolkit import key_of, unseal

d = load("almost-equations")
q, clues = d["q"], [(c["a"], c["b"]) for c in d["clues"]]
for s in product(range(q), repeat=3):
    if all((b - a[0] * s[0] - a[1] * s[1] - a[2] * s[2] + 1) % q <= 2 for a, b in clues):
        print(unseal(key_of(list(s)), d["box"]))
