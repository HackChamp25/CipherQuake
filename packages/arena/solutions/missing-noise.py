from common import load
from toolkit import key_of, solve_mod, unseal

d = load("missing-noise")
print(unseal(key_of(solve_mod(d["A"], d["b"], d["q"])), d["box"]))
