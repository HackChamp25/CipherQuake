from math import isqrt
from common import load

d = load("close-neighbours")
n = d["n"]
a = isqrt(n - 1) + 1
while isqrt(a * a - n) ** 2 != a * a - n:
    a += 1
p = a - isqrt(a * a - n)
m = pow(d["ciphertext"], pow(d["e"], -1, (p - 1) * (n // p - 1)), n)
print(m.to_bytes((m.bit_length() + 7) // 8, "big").decode())
