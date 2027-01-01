from common import load

data = bytes.fromhex(load("one-byte")["ciphertext"])
for key in range(256):
    text = bytes(b ^ key for b in data)
    if b"cq{" in text:
        print(text[text.index(b"cq{"):].decode())
