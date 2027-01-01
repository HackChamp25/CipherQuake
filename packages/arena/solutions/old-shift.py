from common import load, source

d, shift = load("old-shift"), source("old-shift").shift
for places in range(26):
    text = shift(d["ciphertext"], places)
    if "cq{" in text:
        print(text[text.index("cq{"):])
