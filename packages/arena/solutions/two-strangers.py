from common import load
from toolkit import key_of, unseal

d = load("two-strangers")
p, value, alice = d["p"], 1, 0
while value != d["alice_sends"]:
    value, alice = value * d["g"] % p, alice + 1
print(unseal(key_of(pow(d["bob_sends"], alice, p)), d["box"]))
