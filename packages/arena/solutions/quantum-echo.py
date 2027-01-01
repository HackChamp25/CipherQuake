from math import gcd
from common import load

d = load("quantum-echo")
n, a = d["n"], d["a"]


def denominators(x, y):
    """Denominators of the continued fraction of x / y."""
    before, now = 1, 0
    while y:
        whole, (x, y) = x // y, (y, x % y)
        before, now = now, whole * now + before
        yield now


def factor():
    for reading in d["readings"]:
        for r in denominators(reading, 2 ** d["readout_bits"]):
            if r >= n:
                break
            for period in (r, 2 * r):
                if r and period % 2 == 0 and pow(a, period, n) == 1:
                    p = gcd(pow(a, period // 2, n) - 1, n)
                    if 1 < p < n:
                        return p


p = factor()
m = pow(d["ciphertext"], pow(d["e"], -1, (p - 1) * (n // p - 1)), n)
print(m.to_bytes((m.bit_length() + 7) // 8, "big").decode())
