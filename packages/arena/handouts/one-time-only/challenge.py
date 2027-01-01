"""Lamport signatures: hash-based, and safe for exactly one message per key."""
import hashlib
from toolkit import seal

BITS = 64
TARGET = "Open the vault"


def H(data):
    return hashlib.sha256(data).digest()


def bits_of(message):
    digest = int.from_bytes(H(message.encode())[:BITS // 8], "big")
    return [(digest >> i) & 1 for i in range(BITS)]


def sign(sk, message):
    """For each bit of the digest, reveal one of two secrets."""
    return [sk[i][bit].hex() for i, bit in enumerate(bits_of(message))]


def verify(pk, message, signature):
    return all(H(bytes.fromhex(part)).hex() == pk[i][bit]
               for i, (bit, part) in enumerate(zip(bits_of(message), signature)))


def make(flag, rng):
    sk = [[bytes(rng.randrange(256) for _ in range(16)) for _ in range(2)] for _ in range(BITS)]
    pk = [[H(half).hex() for half in pair] for pair in sk]
    day = 0
    while True:  # keep signing ordinary log entries until the key has given away too much
        day += 1
        messages = ["Day %d, log entry %d: all quiet" % (day, i) for i in range(6)]
        if all(any(bits_of(m)[i] == bit for m in messages) for i, bit in enumerate(bits_of(TARGET))):
            break
    forged = "".join(sign(sk, TARGET))
    return {
        "public_key": pk,
        "signed": [{"message": m, "signature": sign(sk, m)} for m in messages],
        "target": TARGET,
        # Opens with the signature on the target: unseal(H("".join(signature).encode()), box)
        "box": seal(H(forged.encode()), flag),
    }
