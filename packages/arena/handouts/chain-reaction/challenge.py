"""A server with a sound key exchange and one cheap random number generator for everything."""
import hashlib
from toolkit import key_of, ring_mul, seal

Q = 3329
N = 64
M = 2 ** 61 - 1


class Generator:
    A, C = 437799614237992725, 1009732533765201

    def __init__(self, state):
        self.state = state

    def step(self):
        self.state = (self.A * self.state + self.C) % M
        return self.state


def small_poly(seed, label):
    """Repeatable small numbers from a seed."""
    out, counter = [], 0
    while len(out) < N:
        block = hashlib.sha256(("%s|%s|%d" % (seed, label, counter)).encode()).digest()
        out += [x % 5 - 2 for x in block if x < 255]
        counter += 1
    return out[:N]


def make(flag, rng):
    a = [rng.randrange(Q) for _ in range(N)]
    server = Generator(rng.randrange(M))

    seed = server.step()  # the key pair
    s, e = small_poly(seed, "s"), small_poly(seed, "e")
    t = [(x + y) % Q for x, y in zip(ring_mul(a, s, Q), e)]

    server.step()  # two internal values nobody sees
    server.step()
    session_ids = [server.step() >> 29 for _ in range(6)]  # the top 32 bits, sent to everyone

    # A customer encrypts 64 random bits to the server, with good randomness.
    bits = [rng.randrange(2) for _ in range(N)]
    r, e1, e2 = ([rng.randrange(-2, 3) for _ in range(N)] for _ in range(3))
    u = [(x + y) % Q for x, y in zip(ring_mul(a, r, Q), e1)]
    v = [(x + y + b * (Q // 2)) % Q for x, y, b in zip(ring_mul(t, r, Q), e2, bits)]
    return {"q": Q, "a": a, "t": t, "session_ids": session_ids, "u": u, "v": v,
            "box": seal(key_of(bits), flag)}
