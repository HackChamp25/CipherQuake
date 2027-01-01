"""A few-time signature in the style of FORS, used more than a few times.

The digest picks one leaf in each of 8 trees, and the signature reveals those leaves. (We list
the leaf hashes instead of building the trees. It does not change the attack.)
"""
import hashlib
from toolkit import seal

TREES = 8
LEAVES = 64
SIGNED = 29
ORDERS = 3000


def H(data):
    return hashlib.sha256(data).digest()


def leaves_of(message):
    return [x % LEAVES for x in H(message.encode())[:TREES]]


def sign(sk, message):
    return [sk[tree][leaf].hex() for tree, leaf in enumerate(leaves_of(message))]


def order(i):
    return "Order %d: release the archive" % i


def make(flag, rng):
    sk = [[bytes(rng.randrange(256) for _ in range(16)) for _ in range(LEAVES)] for _ in range(TREES)]
    week = 0
    while True:
        week += 1
        messages = ["Week %d, notice %d" % (week, i) for i in range(SIGNED)]
        seen = [set(column) for column in zip(*map(leaves_of, messages))]
        open_orders = [i for i in range(ORDERS)
                       if all(leaf in known for leaf, known in zip(leaves_of(order(i)), seen))]
        if len(open_orders) == 1:
            break
    return {
        "public_key": [[H(leaf).hex()[:16] for leaf in tree] for tree in sk],
        "signed": [{"message": m, "signature": sign(sk, m)} for m in messages],
        # boxes[i] opens with a valid signature on order(i): unseal(H("".join(signature).encode()), boxes[i])
        "boxes": [seal(H("".join(sign(sk, order(i))).encode()), flag) for i in range(ORDERS)],
    }
