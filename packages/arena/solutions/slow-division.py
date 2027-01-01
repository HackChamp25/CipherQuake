from common import load
from toolkit import centered, key_of, ring_mul, unseal

d = load("slow-division")
times = {}
for query in d["queries"]:
    times.setdefault(query["position"], {})[query["value"]] = sum(query["cycles"]) / len(query["cycles"])
s = []
for i in sorted(times):
    t = times[i]
    middle = (t[866] + t[1566]) / 2  # always fast, always slow
    # value - 100 * s crosses the step at 1216. Count how many of the four tests are fast.
    s.append(sum(t[v] < middle for v in (1066, 1166, 1266, 1366)) - 2)
q = d["q"]
assert all(abs(centered(x - y, q)) <= 2 for x, y in zip(d["t"], ring_mul(d["a"], s, q)))
print(unseal(key_of(s), d["box"]))
