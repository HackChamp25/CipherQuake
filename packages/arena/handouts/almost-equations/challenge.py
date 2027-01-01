"""Three secret numbers, twelve clues, and every clue may be off by one."""
from toolkit import key_of, seal

Q = 97


def make(flag, rng):
    s = [rng.randrange(Q) for _ in range(3)]
    clues = []
    for _ in range(12):
        a = [rng.randrange(Q) for _ in range(3)]
        b = (sum(x * y for x, y in zip(a, s)) + rng.choice((-1, 0, 1))) % Q
        clues.append({"a": a, "b": b})
    return {"q": Q, "clues": clues, "box": seal(key_of(s), flag)}
