"""A message check made the tempting way: SHA-256(secret + message).

The box opens with the check value of the longer message described below.
"""
import hashlib
from toolkit import seal

SECRET_LENGTH = 16
MESSAGE = b"user=visitor&door=museum"
EXTRA = b"&door=vault"


def padding(length):
    """What SHA-256 adds to the end of any input of this many bytes."""
    return b"\x80" + bytes((55 - length) % 64) + (8 * length).to_bytes(8, "big")


def check(secret, message):
    return hashlib.sha256(secret + message).digest()


def forged_message():
    """The message you must find the check value for. Anyone can build it."""
    return MESSAGE + padding(SECRET_LENGTH + len(MESSAGE)) + EXTRA


def make(flag, rng):
    secret = bytes(rng.randrange(256) for _ in range(SECRET_LENGTH))
    return {"message": MESSAGE.decode(), "check": check(secret, MESSAGE).hex(),
            "box": seal(check(secret, forged_message()), flag)}
