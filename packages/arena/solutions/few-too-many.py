from common import load, source
from toolkit import unseal

d, ch = load("few-too-many"), source("few-too-many")
known = {}
for entry in d["signed"]:
    for tree, (leaf, secret) in enumerate(zip(ch.leaves_of(entry["message"]), entry["signature"])):
        known[tree, leaf] = secret
for i, box in enumerate(d["boxes"]):
    forged = [known.get(place) for place in enumerate(ch.leaves_of(ch.order(i)))]
    if all(forged):
        print(unseal(ch.H("".join(forged).encode()), box))
