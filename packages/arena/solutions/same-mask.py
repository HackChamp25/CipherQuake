from common import load
from toolkit import centered, key_of, solve_mod, unseal

d = load("same-mask")
q, (one, two) = d["q"], d["signatures"]
# z1 - z2 = (c1 - c2) * s, because the mask cancels.
c = [x - y for x, y in zip(one["c"], two["c"])]
z = [x - y for x, y in zip(one["z"], two["z"])]
n = len(c)
# Row i says which coefficient of s meets which coefficient of c to land on x^i.
rows = [[c[i - j] if i >= j else -c[i - j + n] for j in range(n)] for i in range(n)]
s = [centered(x, q) for x in solve_mod(rows, z, q)]
print(unseal(key_of(s), d["box"]))
