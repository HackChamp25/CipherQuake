"""Every letter moves the same number of places along the alphabet."""


def shift(text, places):
    out = ""
    for ch in text:
        if "a" <= ch <= "z":
            ch = chr((ord(ch) - ord("a") + places) % 26 + ord("a"))
        out += ch
    return out


def make(flag, rng):
    places = rng.randrange(1, 26)
    text = "the needle moved at dawn. if you can read this, the password is " + flag
    return {"ciphertext": shift(text, places)}
