from common import load
from toolkit import key_of, lll, unseal


def small_secret(A, b, q):
    """Solve b = A s + e for small s and e, by looking for the short vector (e, s, 1)."""
    m, n = len(A), len(A[0])
    rows = [[q * (i == j) for j in range(m)] + [0] * (n + 1) for i in range(m)]
    for j in range(n):
        rows.append([-A[i][j] for i in range(m)] + [int(k == j) for k in range(n)] + [0])
    rows.append(list(b) + [0] * n + [1])
    for row in lll(rows):
        if abs(row[-1]) == 1 and max(map(abs, row)) <= 2:
            return [x * row[-1] for x in row[m:m + n]]


if __name__ == "__main__":
    d = load("first-reduction")
    print(unseal(key_of(small_secret(d["A"], d["b"], d["q"])), d["box"]))
