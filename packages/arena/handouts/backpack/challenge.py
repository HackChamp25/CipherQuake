"""A knapsack cipher: the ciphertext is the sum of the public weights where the key has a 1."""
from toolkit import key_of, seal

ITEMS = 32


def make(flag, rng):
    weights = [rng.getrandbits(80) for _ in range(ITEMS)]
    chosen = [1] * (ITEMS // 2) + [0] * (ITEMS // 2)
    rng.shuffle(chosen)
    return {"weights": weights, "total": sum(w for w, c in zip(weights, chosen) if c),
            "box": seal(key_of(chosen), flag)}  # a list of 0s and 1s
