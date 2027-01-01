from common import load
from toolkit import centered, key_of, ring_mul, unseal

d = load("no-second-thoughts")
n, q = len(d["a"]), d["q"]
# z = y + c*s. The masks average to nothing, so z lined up against c averages to 6 * s.
total = [0] * n
for sig in d["signatures"]:
    for place, sign in sig["c"].items():
        for i in range(n):
            at = i + int(place)
            total[i] += sign * (sig["z"][at] if at < n else -sig["z"][at - n])
s = [round(x / 6 / len(d["signatures"])) for x in total]


def misses(s):
    return sum(abs(centered(x - y, q)) > 2 for x, y in zip(d["t"], ring_mul(d["a"], s, q)))


if misses(s):  # one rounding may be off: try moving the least certain values
    from itertools import combinations
    exact = [x / 6 / len(d["signatures"]) for x in total]
    shaky = sorted(range(n), key=lambda i: -abs(exact[i] - s[i]))[:12]
    for group in (g for size in (1, 2, 3) for g in combinations(shaky, size)):
        guess = list(s)
        for i in group:
            guess[i] += 1 if exact[i] > s[i] else -1
        if not misses(guess):
            s = guess
            break
print(unseal(key_of(s), d["box"]))
