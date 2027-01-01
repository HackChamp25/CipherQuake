import random
from common import load
from toolkit import key_of, unseal

d = load("needle-in-a-code")
length, weight = d["length"], d["errors"]
# Put the syndrome in an extra column, then guess which columns are free of errors.
rows = [h | s << length for h, s in zip(d["H"], d["syndrome"])]
rng = random.Random(1)


def attempt():
    """Reduce on random columns. If every error sits in those, the right side shows them all."""
    m, order, chosen = list(rows), rng.sample(range(length), length), []
    for column in order:
        k = len(chosen)
        if k == len(m):
            break
        pivot = next((i for i in range(k, len(m)) if m[i] >> column & 1), None)
        if pivot is None:
            continue
        m[k], m[pivot] = m[pivot], m[k]
        top = m[k]
        m = [r ^ top if i != k and r >> column & 1 else r for i, r in enumerate(m)]
        chosen.append(column)
    return sorted(c for c, r in zip(chosen, m) if r >> length & 1)


found = attempt()
while len(found) != weight:
    found = attempt()
print(unseal(key_of(found), d["box"]))
