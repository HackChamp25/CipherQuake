from common import load, source
from toolkit import centered, key_of, unseal

d, ch = load("listening-in"), source("listening-in")
Q, N = ch.Q, ch.N
start = ch.PROLOGUE
work = []
for record in d["records"]:  # line the traces up on the prologue
    power = record["power"]
    at = max(range(12), key=lambda o: sum((x - 20) * power[o + i] for i, x in enumerate(start)))
    work.append(power[at + len(start):at + len(start) + N])
ones = [bin(x).count("1") for x in range(Q)]


def scorer(i, count):
    """How closely the predicted bit counts of a guess follow the first `count` measurements."""
    known = [r["known"][i] for r in d["records"][:count]]
    power = [w[i] for w in work[:count]]
    mean = sum(power) / count
    power = [p - mean for p in power]

    def score(guess):
        model = [ones[guess * k % Q] for k in known]
        m = sum(model) / count
        spread = sum((x - m) ** 2 for x in model) ** 0.5
        return sum(x * p for x, p in zip(model, power)) / spread

    return score


def best_guess(i):
    """Rank every value on a few traces, then the best of them on all traces."""
    short_list = sorted(range(1, Q), key=scorer(i, 50), reverse=True)[:150]
    return max(short_list, key=scorer(i, len(work)))


secret_hat = [best_guess(i) for i in range(N)]
# Undo the transform: the secret itself is small, which also proves the guesses are right.
s = [centered(pow(N, -1, Q) * sum(v * pow(ch.ZETA, -(2 * i + 1) * j, Q) for i, v in enumerate(secret_hat)), Q)
     for j in range(N)]
assert max(map(abs, s)) <= 2, s
print(unseal(key_of(s), d["box"]))
