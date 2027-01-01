"""A good stream cipher, used badly: two messages under the same key and the same nonce."""
import hashlib

BULLETIN = "PUBLIC BULLETIN 14: The harbour siren will be tested at noon on Friday. Please do not be alarmed."


def keystream(key, nonce, length):
    out = b""
    while len(out) < length:
        out += hashlib.sha256(key + nonce + len(out).to_bytes(4, "big")).digest()
    return out[:length]


def encrypt(key, nonce, text):
    data = text.encode()
    return bytes(a ^ b for a, b in zip(data, keystream(key, nonce, len(data)))).hex()


def make(flag, rng):
    key = bytes(rng.randrange(256) for _ in range(32))
    nonce = bytes(12)
    return {
        "bulletin": BULLETIN,
        "first": encrypt(key, nonce, BULLETIN),
        "second": encrypt(key, nonce, "PRIVATE: the real drill is on Monday. Codeword " + flag),
    }
