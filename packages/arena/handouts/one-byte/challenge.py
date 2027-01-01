"""Every byte of the message is XORed with the same secret byte."""


def make(flag, rng):
    key = rng.randrange(128, 256)
    text = "Station log: all quiet, apart from the cat. " + flag
    return {"ciphertext": bytes(b ^ key for b in text.encode()).hex()}
