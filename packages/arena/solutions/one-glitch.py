from math import gcd
from common import load, source

d, ch = load("one-glitch"), source("one-glitch")
n, e = d["n"], d["e"]
for entry in d["log"]:
    off = (pow(entry["signature"], e, n) - ch.number(entry["message"])) % n
    if off:  # wrong modulo p, still right modulo q
        q = gcd(off, n)
        m = pow(d["ciphertext"], pow(e, -1, (q - 1) * (n // q - 1)), n)
        print(m.to_bytes((m.bit_length() + 7) // 8, "big").decode())
