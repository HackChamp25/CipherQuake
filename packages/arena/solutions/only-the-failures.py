from common import load
from toolkit import centered, key_of, unseal

d = load("only-the-failures")
n, q = len(d["A"]), d["q"]
points = [["abcde".index(ch) - 2 for ch in f] for f in d["failures"]]
# Failing vectors stretch along the secret direction (e, -s). Power iteration finds the longest axis.
axis = [float(x) for x in points[0]]
for _ in range(25):
    new = [0.0] * (2 * n)
    for p in points:
        weight = sum(x * y for x, y in zip(p, axis))
        for i, x in enumerate(p):
            new[i] += weight * x
    size = sum(x * x for x in new) ** 0.5
    axis = [x / size for x in new]


def check(s):
    return all(abs(centered(b - sum(x * y for x, y in zip(row, s)), q)) <= 2 for row, b in zip(d["A"], d["b"]))


def search():
    """The axis has no scale or sign. Try them, and let the public key decide."""
    for tenths in range(60, 200):
        for sign in (1, -1):
            s = [round(sign * x * tenths / 10) for x in axis[n:]]
            if check(s):
                return s


s = search()
print(unseal(key_of(s), d["box"]))
