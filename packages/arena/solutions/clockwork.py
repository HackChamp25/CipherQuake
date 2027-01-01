from common import load

c = load("clockwork")["ciphertext"]
# Two known letters give two equations. Subtracting them removes b.
a = (c[0] - c[1]) * pow(ord("c") - ord("q"), -1, 257) % 257
b = (c[0] - a * ord("c")) % 257
print("".join(chr((x - b) * pow(a, -1, 257) % 257) for x in c))
