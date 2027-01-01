from common import load
from toolkit import key_of, unseal

d = load("masked-ball")
table, records = d["table"], d["records"]
count = len(d["records"][0]["power"]) // 2
ones = [bin(x).count("1") - 4 for x in range(256)]
plain = [bytes.fromhex(r["plaintext"]) for r in records]
key = []
for i in range(count):
    first = [r["power"][i] for r in records]
    second = [r["power"][i + count] for r in records]
    a, b = sum(first) / len(first), sum(second) / len(second)
    # Alone, each half is random. Their centred product falls as the hidden value gains 1 bits.
    joint = [0.0] * 256
    for p, x, y in zip(plain, first, second):
        joint[p[i]] += (x - a) * (y - b)
    key.append(min(range(256), key=lambda k: sum(ones[table[v ^ k]] * joint[v] for v in range(256))))
print(unseal(key_of(key), d["box"]))
