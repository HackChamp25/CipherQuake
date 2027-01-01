"""Code-based cryptography: find ten flipped bits from their syndrome."""
from toolkit import key_of, seal

LENGTH = 128
CHECKS = 64
ERRORS = 10


def make(flag, rng):
    """Row i of H is a 128-bit number. Bit j of the number is column j."""
    H = [rng.getrandbits(LENGTH) for _ in range(CHECKS)]
    positions = sorted(rng.sample(range(LENGTH), ERRORS))
    error = sum(1 << j for j in positions)
    syndrome = [bin(row & error).count("1") % 2 for row in H]
    return {"length": LENGTH, "errors": ERRORS, "H": H, "syndrome": syndrome,
            "box": seal(key_of(positions), flag)}  # sorted list of positions
