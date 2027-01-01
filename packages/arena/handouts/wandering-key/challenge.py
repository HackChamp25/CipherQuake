"""XOR with a key of five bytes, repeated over and over."""

KEY_LENGTH = 5


def make(flag, rng):
    key = [rng.randrange(128, 256) for _ in range(KEY_LENGTH)]
    text = ("The old lighthouse keeper wrote everything down twice, once for the harbour and once "
            "for the sea. He never said which copy was the true one. " + flag + " is how he signed the last page.")
    return {"ciphertext": bytes(b ^ key[i % KEY_LENGTH] for i, b in enumerate(text.encode())).hex()}
