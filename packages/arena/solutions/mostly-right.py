import random
from common import load
from toolkit import key_of, solve_mod, unseal

d = load("mostly-right")
q, A, b = d["q"], d["A"], d["b"]
rng = random.Random(3)
while True:
    pick = rng.sample(range(len(A)), len(A[0]))  # hope that all 24 are exact
    s = solve_mod([A[i] for i in pick], [b[i] for i in pick], q)
    if s and sum(sum(x * y for x, y in zip(row, s)) % q == v for row, v in zip(A, b)) > len(A) // 2:
        break
print(unseal(key_of(s), d["box"]))
