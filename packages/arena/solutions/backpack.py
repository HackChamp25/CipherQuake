from common import load
from toolkit import key_of, lll, unseal

d = load("backpack")
w, n, big = d["weights"], len(d["weights"]), 2 ** 20
# 2 * choice - 1 is a vector of +1 and -1: very short, and its last column must be exactly zero.
rows = [[2 * (i == j) for j in range(n)] + [0, big * w[i]] for i in range(n)]
rows.append([-1] * n + [1, -big * d["total"]])
for row in lll(rows):
    if row[-1] == 0 and all(abs(x) == 1 for x in row[:-1]):
        print(unseal(key_of([(x * row[n] + 1) // 2 for x in row[:n]]), d["box"]))
