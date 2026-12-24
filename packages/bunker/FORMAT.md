# Bunker file formats, version 1

Status: **fixed.** The files in `test/fixtures/v1` must open forever. Read [THREAT_MODEL.md](THREAT_MODEL.md) first.

## Conventions

- Integers are unsigned and big-endian. `u8`, `u16`, `u32` and `u64` give the size in bits.
- `L(x)` is the length of `x` in bytes as a `u32`, followed by `x`.
- Labels are ASCII. `||` joins bytes.
- Random bytes come from `crypto.getRandomValues`.
- AEAD means XChaCha20-Poly1305: 32-byte key, 24-byte nonce, 16-byte tag at the end.
- Readers reject unknown versions and algorithms, nonzero reserved bytes, wrong lengths and trailing bytes.

## Algorithms

A vault's `suite` byte is the sum of its algorithms. Fields always appear in this order.

| Bit | Algorithm | Private seed | Public key | Ciphertext |
|---|---|---|---|---|
| 1 | ML-KEM-1024 | 64 | 1,568 | 1,568 |
| 2 | HQC-5, specification v5.1 | 32 | 7,237 | 14,421 |
| 4 | X25519 | 32 | 32 | 32 |

Valid suites are 7 (all three), 6, 5 and 3. Anything else is rejected. Each algorithm yields a 32-byte shared secret. For X25519 the ciphertext is a one-time public key, and an all-zero shared secret is rejected.

A different HQC version, including a final NIST standard that differs, must use a new bit.

## Key ID

```
keyId = SHA3-256( L("cipherquake-bunker/v1/key-id")
                  || L(ML-KEM public key) || L(HQC public key) || L(X25519 public key) )
```

This is the fingerprint people compare. It always covers all three keys.

## Address file, `.cqaddr` (8,881 bytes)

| Offset | Size | Field |
|---|---|---|
| 0 | 8 | `CQBADDR1` |
| 8 | 1 | Version, 1 |
| 9 | 1 | Suite, always 7 |
| 10 | 2 | Reserved, zero |
| 12 | 8,837 | The three public keys |
| 8,849 | 32 | Key ID |

The key ID catches accidental damage. It cannot catch a deliberate swap, because an attacker can recalculate it.

## Key file, `.cqkey` (244 bytes)

| Offset | Size | Field |
|---|---|---|
| 0 | 8 | `CQBKEYS1` |
| 8 | 1 | Version, 1 |
| 9 | 1 | Suite, always 7 |
| 10 | 2 | Reserved, zero |
| 12 | 32 | Key ID |
| 44 | 32 | Random salt |
| 76 | 24 | Random nonce |
| 100 | 144 | AEAD of the three private seeds (128 bytes and tag) |

- AEAD key: `scrypt(passphrase, salt, N = 2^17, r = 8, p = 1, 32 bytes)`. The passphrase is normalised to NFKC and encoded as UTF-8.
- Associated data: bytes 0 to 99.
- The scrypt settings belong to the version. They are not stored, so a modified file cannot weaken them or demand huge amounts of memory.
- After unlocking, the reader derives the public keys from the seeds and checks the key ID.
- Bunker suggests a random passphrase. One you type must have at least 12 characters, which does not make it strong.

## Vault file, `.cqvault`

| Size | Field |
|---|---|
| 8 | `CQBVALT1` |
| 1 | Version, 1 |
| 1 | Suite: 7, 6, 5 or 3 |
| 2 | Reserved, zero |
| 32 | Key ID |
| 16,021 for suite 7 | One ciphertext for each algorithm in the suite |
| 24 | Wrap nonce |
| 48 | AEAD of the file key (32 bytes and tag) |
| 24 | Body nonce |
| 8 | Body length, tag included, as `u64` |
| Body length | AEAD of the contents |

With all three algorithms, the overhead is 16,185 bytes plus the small table of file names.

### Wrapping key

For the algorithms in the suite, in order, `K` is the shared secret, `c` the ciphertext and `ek` the public key:

```
wrapKey = SHA3-256( L("cipherquake-bunker/v1/combine") || L(suite)
                    || L(K) for each || L(c) for each || L(ek) for each )
```

This follows the pattern in NIST SP 800-227, equation 15 and section 4.6.3. Including the ciphertexts matters: hashing only the secrets can lose protection against active attackers if one algorithm fails.

- The file key is 32 random bytes, made fresh for each new vault.
- Associated data for the wrap: everything before the wrap nonce.
- Associated data for the body: `cipherquake-bunker/v1/body`. It leaves out the suite, so a re-wrap can keep the body unchanged.

### Contents

```
u32 file count
for each file:  u16 name length || name in UTF-8 || u64 size || bytes
```

Names are hidden inside the body. A reader rejects empty or duplicate names, path separators, control characters, `.` and `..`. Nothing is compressed. Folders and dates are not stored.

Version 1 limits a vault to 256 MiB of contents, including this table, and 10,000 files, because everything is held in memory.

## Operations

**Seal** (address, files): check the address, show its fingerprint, make a file key, run each algorithm, wrap the key, encrypt the contents.

**Open** (vault, key file, passphrase): check the key IDs match, unlock the seeds, recover each shared secret, unwrap the file key, decrypt the contents. Nothing is shown until the whole body passes its check. Errors distinguish a wrong key file, a wrong passphrase or damaged key file, and a damaged vault.

**Drop an algorithm** (vault, key file, passphrase, algorithm):

1. Open the vault completely, to prove it is sound.
2. Run fresh encapsulations for the remaining algorithms, at least two.
3. Wrap the same file key with the new wrapping key and a new nonce.
4. Copy the body nonce, length and body byte for byte.
5. Open the new vault and compare the contents before offering it.

Reusing the file key is safe here because a vault is never edited: the same key and nonce only ever cover the same contents. Changing the contents means making a new vault with a new file key.

## Tests

`packages/bunker/test` covers:

- The first five official HQC-5 v5.1 vectors, and ML-KEM and X25519 against Node's built-in crypto.
- Fixed example files, so an accidental format change fails the tests.
- One changed bit in each small field, and in samples across the long ones: opening must fail.
- Truncated, extended and hostile files, including false lengths and bad names.
- Each algorithm's private seed replaced in turn: the vault must not open.
- Every drop, checking that the body is unchanged and the old vault still opens.
- Wrong passphrase, wrong key file and swapped address.

They do not test timing, memory or randomness quality.
