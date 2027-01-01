from common import load, source
from toolkit import key_of, lll, unseal

d, digest = load("short-nonces"), source("short-nonces").digest
q, sigs, B = d["q"], d["signatures"], 2 ** 64
# k_i = h_i/s_i + x * r_i/s_i (mod q), and every k_i is below B.
t = [s["r"] * pow(s["s"], -1, q) % q for s in sigs]
h = [digest(s["message"], q) * pow(s["s"], -1, q) % q for s in sigs]
n = len(sigs)
rows = [[q * q * (i == j) for j in range(n)] + [0, 0] for i in range(n)]
rows.append([q * x for x in t] + [B, 0])
rows.append([q * x for x in h] + [0, q * B])


def private_key():
    for row in lll(rows):
        k = abs(row[0]) // q
        x = (sigs[0]["s"] * k - digest(sigs[0]["message"], q)) * pow(sigs[0]["r"], -1, q) % q
        if pow(d["g"], x, d["p"]) == d["y"]:
            return x


print(unseal(key_of(private_key()), d["box"]))
