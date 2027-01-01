from common import load
from toolkit import key_of, solve_mod, unseal

d = load("two-kinds-of-noise")
q, n = d["q"], len(d["A"][0])
rows, right = [], []
for a, b in zip(d["A"], d["b"]):
    # The error e = b - a.s is 0 or 1, so e * (e - 1) = 0 exactly. Expand it, and treat every
    # product s_i * s_j as an unknown of its own.
    row = [a[i] * a[j] * (1 if i == j else 2) for i in range(n) for j in range(i, n)]
    rows.append(row + [(1 - 2 * b) * x for x in a])
    right.append(b - b * b)
print(unseal(key_of(solve_mod(rows, right, q)[-n:]), d["box"]))
