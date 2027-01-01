"""CipherQuake Arena toolkit. Plain Python 3.8 or later, nothing to install.

Everything here is for toy parameters. Never protect anything with it.
"""
import hashlib
import json


def key_of(value):
    """Turn any recovered secret (a number, or a list of numbers) into a 32-byte key."""
    return hashlib.sha256(json.dumps(value, separators=(",", ":")).encode()).digest()


def _pad(key, length):
    out = b""
    while len(out) < length:
        out += hashlib.sha256(b"pad" + key + len(out).to_bytes(4, "big")).digest()
    return out[:length]


def seal(key, text):
    """Lock some text with a 32-byte key. Returns hex."""
    data = text.encode()
    body = bytes(a ^ b for a, b in zip(data, _pad(key, len(data))))
    return (body + hashlib.sha256(b"tag" + key + body).digest()[:16]).hex()


def unseal(key, box):
    """Open a sealed box. Returns None when the key is wrong."""
    raw = bytes.fromhex(box)
    body, tag = raw[:-16], raw[-16:]
    if hashlib.sha256(b"tag" + key + body).digest()[:16] != tag:
        return None
    return bytes(a ^ b for a, b in zip(body, _pad(key, len(body)))).decode()


def centered(x, q):
    """The representative of x mod q that is closest to zero."""
    x %= q
    return x - q if x > q // 2 else x


def ring_mul(a, b, q):
    """Multiply polynomials mod (x^n + 1, q). Whatever wraps around comes back negated."""
    n = len(a)
    out = [0] * n
    for i, x in enumerate(a):
        if x:
            for j, y in enumerate(b):
                if i + j < n:
                    out[i + j] += x * y
                else:
                    out[i + j - n] -= x * y
    return [v % q for v in out]


def solve_mod(rows, rhs, q):
    """Solve rows * x = rhs modulo a prime q. None if there is no single answer."""
    m = [[v % q for v in row] + [r % q] for row, r in zip(rows, rhs)]
    width = len(rows[0])
    for col in range(width):
        pivot = next((i for i in range(col, len(m)) if m[i][col]), None)
        if pivot is None:
            return None
        m[col], m[pivot] = m[pivot], m[col]
        inverse = pow(m[col][col], -1, q)
        m[col] = [v * inverse % q for v in m[col]]
        for i in range(len(m)):
            f = m[i][col]
            if i != col and f:
                m[i] = [(v - f * w) % q for v, w in zip(m[i], m[col])]
    if any(row[width] for row in m[width:]):
        return None
    return [row[width] for row in m[:width]]


def is_prime(n):
    """Miller-Rabin with fixed bases. Good enough for these toys."""
    small = (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41)
    if n < 2:
        return False
    for p in small:
        if n % p == 0:
            return n == p
    d, r = n - 1, 0
    while d % 2 == 0:
        d, r = d // 2, r + 1
    for a in small:
        x = pow(a, d, n)
        if x in (1, n - 1):
            continue
        for _ in range(r - 1):
            x = x * x % n
            if x == n - 1:
                break
        else:
            return False
    return True


def lll(basis):
    """LLL lattice reduction with exact integers (delta = 3/4). Rows are basis vectors.

    Hand it a list of linearly independent integer rows. It returns a basis of the
    same lattice whose first rows are short. Slow but never wrong: dimension 40 takes
    seconds, not hours.
    """
    b = [list(row) for row in basis]
    n = len(b)
    d = [1] + [0] * n  # d[i + 1] is the Gram determinant of the first i + 1 rows
    lam = [[0] * n for _ in range(n)]

    def dot(u, v):
        return sum(x * y for x, y in zip(u, v))

    def reduce_row(k, l):
        if 2 * abs(lam[k][l]) <= d[l + 1]:
            return
        r = (2 * lam[k][l] + d[l + 1]) // (2 * d[l + 1])
        b[k] = [x - r * y for x, y in zip(b[k], b[l])]
        for i in range(l):
            lam[k][i] -= r * lam[l][i]
        lam[k][l] -= r * d[l + 1]

    def orthogonalise(k):
        for j in range(k + 1):
            u = dot(b[k], b[j])
            for i in range(j):
                u = (d[i + 1] * u - lam[k][i] * lam[j][i]) // d[i]
            if j < k:
                lam[k][j] = u
            elif u == 0:
                raise ValueError("The rows are not linearly independent")
            else:
                d[k + 1] = u

    orthogonalise(0)
    k, done = 1, 0
    while k < n:
        if k > done:
            done = k
            orthogonalise(k)
        reduce_row(k, k - 1)
        if 4 * d[k + 1] * d[k - 1] < 3 * d[k] * d[k] - 4 * lam[k][k - 1] ** 2:
            b[k], b[k - 1] = b[k - 1], b[k]
            for j in range(k - 1):
                lam[k][j], lam[k - 1][j] = lam[k - 1][j], lam[k][j]
            m = lam[k][k - 1]
            new = (d[k - 1] * d[k + 1] + m * m) // d[k]
            for i in range(k + 1, done + 1):
                t = lam[i][k]
                lam[i][k] = (d[k + 1] * lam[i][k - 1] - m * t) // d[k]
                lam[i][k - 1] = (new * t + m * lam[i][k]) // d[k + 1]
            d[k] = new
            k = max(1, k - 1)
        else:
            for l in range(k - 2, -1, -1):
                reduce_row(k, l)
            k += 1
    return b
