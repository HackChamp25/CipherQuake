# Bunker threat model

Status: **version 1, built.** Sources checked on 24 December 2026.

> **EXPERIMENTAL: not independently reviewed. Don't use it for your only copy of anything.**

The file layouts are in [FORMAT.md](FORMAT.md).

## What it is

Bunker encrypts files in your browser. It uses three kinds of file:

| File | Contents | Secret? |
|---|---|---|
| Address (`.cqaddr`) | Three public keys | No, but it must be the right one |
| Vault (`.cqvault`) | Your encrypted files | No, it is built to survive being stolen |
| Key (`.cqkey`) | Three private keys, sealed with a passphrase | Yes |

Sealing needs only the address. Opening needs the key file and its passphrase. Store the key file away from the vaults.

## What it protects

The contents, names and number of your files, and the ability to notice that a vault was altered.

## Attackers considered

| Attacker has | Result |
|---|---|
| The vault, now or saved for later | Must break every algorithm the vault uses |
| The vault and a quantum computer that breaks X25519 | Still faces ML-KEM and HQC |
| The vault and a break of any one algorithm | Still faces the others |
| The vault and the address | Same as the vault alone. The address is public |
| The key file, but no passphrase | Can guess passphrases offline. Each guess costs one scrypt run |
| **The vault, the key file and the passphrase** | **Reads everything** |
| The ability to change a vault | Opening fails. No partial contents are shown |

**The key file bypasses all three algorithms.** Someone who has the vault and the key file needs only the passphrase. The three-algorithm claim is about a stolen vault on its own.

## What it does not protect against

- **A compromised computer, browser, extension or copy of this site.** Any of them can read files and passphrases as you use them.
- **A swapped address.** If someone replaces your address file, you seal to them. Compare the fingerprint first.
- **Forged vaults.** Anyone with your address can make a vault that opens correctly. Opening proves that a vault was not altered after sealing. It does not prove who made it.
- **Old copies put back.** Bunker cannot tell that a vault is an earlier version.
- **Loss.** Without the key file or passphrase there is no recovery.
- **What a vault shows openly:** that it is a Bunker vault, its approximate content size, its algorithms, and which address it was sealed to. Two vaults for the same address can be linked.
- **Timing and memory attacks by code on the same computer.** JavaScript cannot promise constant time or reliably erase secrets.
- **Traces left by saving opened files**, including browser download history.

## Does this need three public-key algorithms?

Not if only you ever use it. A random symmetric key in the key file would be simpler, and 256-bit symmetric encryption is not what quantum computers threaten. Public keys earn their place when the machine or person sealing files should not be able to open them. That is why there is an address file.

## Dropping an algorithm

This makes a new vault whose file key is wrapped by the two remaining algorithms. The encrypted contents do not change.

- **Dropping a broken algorithm adds no secrecy.** The other two were already protecting the vault. It removes dead weight, and code you may no longer want to run.
- **Dropping a sound algorithm makes the new vault weaker.**
- **Copies stolen earlier keep their old protection.** Nothing done now can change them.
- At least two algorithms must remain, so at least one is always post-quantum.
- Bunker cannot delete the old vault for you.

## Algorithms

| Kind | Choice | Standard |
|---|---|---|
| Lattice | ML-KEM-1024 | FIPS 203, final |
| Code-based | HQC-5, specification v5.1 | Selected by NIST. The standard is not published |
| Elliptic curve | X25519 | RFC 7748 |
| File encryption | XChaCha20-Poly1305 | Widely used. The extended-nonce version is not an RFC |
| Combining secrets | SHA3-256 | FIPS 202, in the pattern of NIST SP 800-227 section 4.6 |
| Passphrase | scrypt, 128 MiB | RFC 7914 |

This is not a FIPS-validated or NIST-approved product.

### Why not Classic McEliece?

It was the natural conservative choice until this year.

- In a [notice dated 29 September 2026](https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Notes_Classic_McEliece.pdf?__blob=publicationFile&v=2), Germany's BSI says it should "currently no longer be used in new developments". New papers claim much cheaper attacks on its structure. BSI says they do not enable a practical attack on the parameters it recommends, and that the newest have not finished peer review.
- [liboqs 0.17.0](https://github.com/open-quantum-safe/liboqs/releases) turned it off by default and plans to remove it in 0.18.0.

BSI says HQC is not affected by those results.

### Limits of HQC

- **The final standard may differ.** A later version would get a new algorithm number. Old vaults would still need the v5.1 code to open.
- **It is newer** and has been studied for less time than McEliece's 1978 design.
- **"Different maths" is not "unrelated maths".** HQC and ML-KEM rest on different hard problems, but both hide secrets with small random errors in structured algebra. An advance against one could inspire work on the other.

## Libraries

All are pinned to exact versions, with no other dependencies.

| Library | Used for | Maintenance | Independent audit |
|---|---|---|---|
| `@noble/post-quantum` 0.8.1 | ML-KEM | Active, December 2026 release | **None.** Self-audited at 0.6.1 |
| `@webpqc/hqc` 0.2.0 | HQC | Active but new: first release 28 November 2026, one npm maintainer | **None.** Its README says it is at an early stage |
| `@noble/curves` 2.5.2 | X25519 | Active, December 2026 release | Trail of Bits, August 2026, at 2.3.0, scope "everything" (per its README) |
| `@noble/ciphers` 2.5.0 | XChaCha20-Poly1305 | Active, December 2026 release | Cure53, September 2024, at 1.0.0, scope "everything" (per its README) |
| `@noble/hashes` 2.5.1 | SHA-3, scrypt | Active, December 2026 release | Cure53, January 2022, at 1.0.0. Its report discusses scrypt |

Every audit predates the version we use. **`@webpqc/hqc` is the weakest link, and "established" is a stretch for it.** The design limits the damage: if its output were worthless, ML-KEM and X25519 would still protect the vault. It would not limit malicious code in the package, which could read everything in the page. The other libraries carry that risk too.

What we checked: with the 300 official test vectors from the HQC reference repository (100 for each size), it gave the right public key and shared secret every time. After one bit of each ciphertext was changed, it gave a different secret every time. This does not test side channels. We also read its source, apart from the unrolled Keccak rounds, which we skimmed. We saw no network access or dynamic code, randomness from `crypto.getRandomValues`, and a tamper check that does not branch on its result. That was a sanity check, not an audit.

Alternatives considered:

- **`@oqs/liboqs-js` 0.15.1:** from the Open Quantum Safe project, but its repository says it "currently has no active maintenance", and its key sizes show an older, incompatible HQC.
- **`mceliece` 5.0.4:** last changed in 2023, and it is Classic McEliece.

Several other npm packages offer HQC. We did not evaluate them.
