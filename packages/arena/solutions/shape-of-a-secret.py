import random
from itertools import product
from common import load, source
from toolkit import key_of, unseal

d, ch = load("shape-of-a-secret"), source("shape-of-a-secret")
X, n = d["signatures"], ch.N


def dot(u, v):
    return sum(x * y for x, y in zip(u, v))


# The covariance of the cloud is B^T B / 12. Use it to squash the slanted box into a cube.
cov = [[12 * sum(p[i] * p[j] for p in X) / len(X) for j in range(n)] for i in range(n)]
L = [[0.0] * n for _ in range(n)]  # Cholesky: cov = L L^T
for i in range(n):
    for j in range(i + 1):
        v = cov[i][j] - dot(L[i][:j], L[j][:j])
        L[i][j] = v ** 0.5 if i == j else v / L[j][j]


def squash(p):
    y = []
    for i in range(n):
        y.append((p[i] - dot(L[i][:i], y)) / L[i][i])
    return y


def unsquash(w):
    return [dot(L[i], w) for i in range(n)]


cube = [squash(p) for p in X]
rng = random.Random(2)


def descend():
    """Along a cube's edges the fourth moment is smallest. Walk downhill to one."""
    w = [rng.gauss(0, 1) for _ in range(n)]
    for _ in range(12):  # converges very quickly
        size = dot(w, w) ** 0.5
        w = [x / size for x in w]
        g = [0.0] * n
        for p in cube:
            c = dot(p, w) ** 3
            for i in range(n):
                g[i] += c * p[i]
        # Fixed-point step for a uniform source with variance 1/12.
        w = [3 * x / 12 - 12 * y / len(cube) for x, y in zip(w, g)]
    size = dot(w, w) ** 0.5
    return [x / size for x in w]


edges = []
while len(edges) < n:
    w = descend()
    if all(abs(dot(w, e)) < 0.5 for e in edges):
        edges.append(w)
rough = [unsquash(w) for w in edges]


def candidates(row):
    """Whole-number rows near the estimate, nearest first."""
    choices = [sorted(range(int(x // 1) - 1, int(x // 1) + 3), key=lambda k: abs(k - x))[:2] for x in row]
    return sorted((list(c) for c in product(*choices)), key=lambda c: sum((a - b) ** 2 for a, b in zip(c, row)))[:8]


def solve():
    for rows in product(*(candidates(r) for r in rough)):
        if abs(ch.determinant([list(r) for r in rows])) == d["determinant"]:
            flag = unseal(key_of(ch.tidy(rows)), d["box"])
            if flag:
                return flag


print(solve())
