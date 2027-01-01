from common import load

c = load("no-padding")["ciphertext"]
low, high = 0, 2 ** 200
while low < high:  # whole-number cube root by halving
    middle = (low + high) // 2
    low, high = (middle + 1, high) if middle ** 3 < c else (low, middle)
assert low ** 3 == c
print(low.to_bytes((low.bit_length() + 7) // 8, "big").decode())
