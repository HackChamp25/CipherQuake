from common import load

data = bytes.fromhex(load("wandering-key")["ciphertext"])
# Every fifth byte shares a key byte, and the most common byte of English text is a space.
key = []
for i in range(5):
    column = data[i::5]
    key.append(max(range(128, 256), key=lambda k: sum(chr(b ^ k).isalpha() + 2 * (b ^ k == 32) for b in column)))
text = bytes(b ^ key[i % 5] for i, b in enumerate(data)).decode()
print(text[text.index("cq{"):text.index("}") + 1])
