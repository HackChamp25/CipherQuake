from common import load, source
from toolkit import unseal

d, ch = load("downhill-only"), source("downhill-only")
forged = []
for i, want in enumerate(ch.digits_of(d["target"])):
    for entry in d["signed"]:
        have = ch.digits_of(entry["message"])[i]
        if have <= want:
            forged.append(ch.walk(bytes.fromhex(entry["signature"][i]), want - have).hex())
            break
assert ch.verify(d["public_key"], d["target"], forged)
print(unseal(ch.H("".join(forged).encode()), d["box"]))
