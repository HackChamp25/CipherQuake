from common import load
from toolkit import key_of, unseal

d = load("many-small-clocks")
p, g, target = d["p"], d["g"], d["alice_sends"]
factors, rest, f = [], p - 1, 2
while rest > 1:
    if rest % f == 0:
        factors.append(f)
        rest //= f
    else:
        f += 1
x, size = 0, 1
for f in factors:
    # Raising to (p - 1) / f squeezes the problem onto a clock with only f hours.
    small_g, small_t = pow(g, (p - 1) // f, p), pow(target, (p - 1) // f, p)
    value, r = 1, 0
    while value != small_t:
        value, r = value * small_g % p, r + 1
    x += size * ((r - x) * pow(size, -1, f) % f)  # Chinese remainder theorem
    size *= f
print(unseal(key_of(pow(d["bob_sends"], x, p)), d["box"]))
