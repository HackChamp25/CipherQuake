"""Signatures that are short, valid, and all land inside a box with a secret shape.

Each signature is u1*b1 + ... + u5*b5, where the b's are the secret basis and each u is
uniform between -1/2 and 1/2. No signature gives a basis vector away. Together they might.
"""
from toolkit import key_of, seal

N = 5
COUNT = 12000


def determinant(rows):
    if len(rows) == 1:
        return rows[0][0]
    return sum((-1) ** j * x * determinant([r[:j] + r[j + 1:] for r in rows[1:]])
               for j, x in enumerate(rows[0]))


def tidy(basis):
    """One agreed form: first non-zero number of each row positive, rows sorted."""
    rows = []
    for row in basis:
        lead = next(x for x in row if x)
        rows.append([x if lead > 0 else -x for x in row])
    return sorted(rows)


def make(flag, rng):
    while True:
        basis = [[rng.randrange(-4, 5) + (9 if i == j else 0) for j in range(N)] for i in range(N)]
        if abs(determinant(basis)) > 20000:
            break
    points = []
    for _ in range(COUNT):
        u = [rng.random() - 0.5 for _ in range(N)]
        points.append([round(sum(c * row[j] for c, row in zip(u, basis)), 2) for j in range(N)])
    return {"signatures": points, "determinant": abs(determinant(basis)),
            "box": seal(key_of(tidy(basis)), flag)}
