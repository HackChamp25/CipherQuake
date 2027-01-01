from math import gcd
from common import load

d = load("shared-primes")
n = d["moduli"][d["device"]]
p = next(g for i, m in enumerate(d["moduli"]) if i != d["device"] for g in [gcd(n, m)] if g > 1)
m = pow(d["ciphertext"], pow(d["e"], -1, (p - 1) * (n // p - 1)), n)
print(m.to_bytes((m.bit_length() + 7) // 8, "big").decode())
