from common import load, source
from toolkit import centered, key_of, lll, ring_mul, unseal

d, ch = load("chain-reaction"), source("chain-reaction")
M, A, C, q = ch.M, ch.Generator.A, ch.Generator.C, d["q"]
ids, B = d["session_ids"], 2 ** 29

# Crack 1: state_i = ids[i] * B + low_i. Each state is a known line in the first one:
#   low_i = A^i * low_0 + known_i (mod M), and every low_i is small.
n = len(ids)
power, shift, known = 1, 0, []
for i in range(n):
    known.append((power, (power * ids[0] * B + shift - ids[i] * B) % M))
    power, shift = power * A % M, (shift * A + C) % M
rows = [[M * (i == j) for j in range(n)] + [0] for i in range(1, n)]
rows.append([p for p, _ in known] + [0])
rows.append([k for _, k in known] + [B])


def first_state():
    for row in lll(rows):
        if abs(row[-1]) == B:
            low = row[0] * row[-1] // B
            state = ids[0] * B + low
            check = ch.Generator(state)
            if [state >> 29] + [check.step() >> 29 for _ in ids[1:]] == ids:
                return state


# Crack 2: run the generator backwards, past the two hidden values, to the key pair's seed.
state = first_state()
for _ in range(3):
    state = (state - C) * pow(A, -1, M) % M
s = ch.small_poly(state, "s")
assert all(abs(centered(x - y, q)) <= 2 for x, y in zip(d["t"], ring_mul(d["a"], s, q)))

# Crack 3: with the private key, decrypt the customer's bits.
noisy = [(x - y) % q for x, y in zip(d["v"], ring_mul(d["u"], s, q))]
bits = [int(q // 4 < x < 3 * q // 4) for x in noisy]
print(unseal(key_of(bits), d["box"]))
