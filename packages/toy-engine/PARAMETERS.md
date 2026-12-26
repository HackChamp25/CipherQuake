# Toy parameters

**Toy parameters: not real security.** They are chosen so that demos finish quickly and you can follow the arithmetic.

Measured on 24 December 2026 with `pnpm measure` (15 seconds per scheme, fixed seed). The number of runs depends on your machine.

| Scheme | Parameters | Measured |
| --- | --- | --- |
| TOY-KEM-32 | n=32, k=2, q=3329, secrets and noise in {-2..2}, 32-bit message, no compression | 0 failures in 42,060 round trips. Noise standard deviation 11.4, worst seen 64, limit 832 |
| TOY-SIG-32 | n=32, k=l=2, q=40961, tau=6, beta=12, gamma1=gamma2=2048 | 0 of 30,480 honest signatures rejected. 2.20 signing attempts on average, worst 17 |
| TOY-CURVE-24 | y² = x³ - 3x + 31 over p=16777199, prime order 16782299 | Shared secrets agree in every test run. Broken on purpose by `solveDiscreteLog`, a classical search of about 2 × 4,097 steps at most |
| TOY-HINT-32 | TOY-SIG-32 with 8 bits dropped from each number of the public key, at most 16 hints | 0 of 11,682 honest signatures rejected, measured on 26 December 2026. 2.09 hints on average, most 9, none in 12% of signatures |
| TOY-HYBRID | TOY-KEM-32 and TOY-CURVE-24 mixed in one hash, unsigned | Both sides agree in every test run |
| TOY-TOOL | TOY-SIG-32 over a file, with a 16 KB buffer | Files up to the limit verify in every test run |

## Why these values

- **q = 3329** is the real ML-KEM modulus, kept so the KyberSlash numbers look familiar. The toy's noise would allow a much smaller one. Replaying the measured noise against other moduli: q=257 never failed, q=193 failed 0.083% of runs, q=127 failed 16.5%, q=97 failed 61%.
- **q = 40961** is a prime with q - 1 = 10 × 4096, so the high/low split divides evenly.
- **gamma1 = 2048** packs two mask values into three bytes, which makes the 2017 Dilithium mistake easy to reproduce.
- **315 / 2^20** replaces division by 3329. It was found by search and is checked against real division for every possible input.
- The curve was found by counting points. Search script: `experiments/find-parameters.ts` (about 45 seconds).
