from common import load

d = load("said-twice")
first, second = bytes.fromhex(d["first"]), bytes.fromhex(d["second"])
text = bytes(x ^ y ^ z for x, y, z in zip(first, second, d["bulletin"].encode())).decode()
print(text[text.index("cq{"):])
