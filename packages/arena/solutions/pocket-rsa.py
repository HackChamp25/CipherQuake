from common import load

d = load("pocket-rsa")
n = d["n"]
p = next(i for i in range(3, n, 2) if n % i == 0)
private = pow(d["e"], -1, (p - 1) * (n // p - 1))
blocks = [pow(c, private, n) for c in d["blocks"]]
print(b"".join(m.to_bytes((m.bit_length() + 7) // 8, "big") for m in blocks).decode())
