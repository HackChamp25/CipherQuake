# Understand CipherQuake from zero

No maths background needed. Read a part, do its "See it" step on the site, then move on. The last part helps you explain it to someone else.

Open [cipherquake.vercel.app](https://cipherquake.vercel.app), or run your own copy with `corepack pnpm dev`.

## 1. The idea in one minute

When you open a bank website, your browser and the bank agree on a secret key, and use it to scramble everything they send. The clever part is that they agree on it while strangers can listen.

The usual ways of doing that rely on maths problems that ordinary computers cannot solve in any useful time. A large enough **quantum computer** could solve some of them. Nobody has one that big yet, and nobody knows when, or if, one will exist.

The new methods built to resist quantum computers are called **post-quantum cryptography**, or PQC. CipherQuake shows why they are needed, how they go wrong, how to test them and how to combine them.

## 2. The words you need

| Word | Meaning |
|---|---|
| **Encrypt / decrypt** | Scramble a message / unscramble it |
| **Key** | The secret number that does the scrambling |
| **Ciphertext** | The scrambled message |
| **Symmetric encryption** | The same key locks and unlocks. Fast. Used for the data itself |
| **Public key / private key** | A pair. Share the public one with anyone, and keep the private one secret |
| **KEM** (key encapsulation mechanism) | A way to send someone a fresh secret key using their public key |
| **Signature** | Proof that a message came from the holder of a private key and was not changed |
| **Hash** | A fingerprint of data. Change one letter and the whole fingerprint changes |
| **Random numbers** | Where keys come from. If they can be guessed, so can the key |

Think of a KEM as an open box with a snap lock. Anyone can put a secret in and snap it shut. Only the owner can open it.

## 3. How two strangers share a secret today

Here is a tiny real example, called Diffie-Hellman. "Mod 23" means "divide by 23 and keep the remainder".

1. Everyone knows two numbers: 5 and 23.
2. Alice secretly picks 6. She sends 5⁶ mod 23 = **8**.
3. Bob secretly picks 15. He sends 5¹⁵ mod 23 = **19**.
4. Alice works out 19⁶ mod 23 = **2**. Bob works out 8¹⁵ mod 23 = **2**.

Both have the secret 2. An eavesdropper saw 5, 23, 8 and 19, but not 6, 15 or 2.

Going backwards, from 8 to 6, is easy here because the numbers are tiny. With huge numbers it is hopeless for ordinary computers. **Elliptic curves**, such as X25519, are a more efficient version of the same idea.

**What a quantum computer changes:** a method called **Shor's algorithm** could do that backwards step efficiently, on a large enough machine. It is not "trying every key at once". It exploits a pattern in this particular kind of maths.

Symmetric encryption has no such pattern. With 256-bit keys it is not considered at risk in the same way. The weak point is agreeing on the key.

## 4. Why worry before the machine exists

Someone can record your scrambled traffic today, store it, and unscramble it years later. This is called **harvest now, decrypt later**.

There is a simple test. Add:

- the years your data must stay secret, and
- the years it will take you to switch to new protection.

If the total is more than the years until a big quantum computer exists, some of your data is exposed. This is Mosca's inequality. For example, 10 years of secrecy plus 7 years to switch is 17. If the machine arrives in 15, you are 2 years too late.

The day it arrives is nicknamed **Q-Day**. Nobody knows the date, so our site makes you choose one.

**See it:** open the **Simulator**. Record the chat, jump to Q-Day, and watch it get read. Then replay it with hybrid protection.

## 5. The new maths

### Lattices (ML-KEM and ML-DSA)

Find two numbers, *a* and *b*:

- 2a + b = 7
- a + 3b = 11

That is school maths: a = 2, b = 3. Now suppose every answer is slightly wrong, and you do not know by how much:

- 2a + b ≈ 8
- a + 3b ≈ 10

With two unknowns you can still guess. With hundreds of unknowns, and numbers that wrap round like a clock, no efficient way to solve it is known, even for quantum computers. The small errors hide the secret.

- **ML-KEM** (once called Kyber) shares keys this way.
- **ML-DSA** (once called Dilithium) makes signatures.

NIST, the US standards body, published both in 2024.

### Error-correcting codes (HQC)

These codes normally repair damaged data, such as a scratched disc. Here the damage is deliberate. The owner knows a trick for removing it, and everyone else sees noise. NIST has selected HQC, but has not published its standard yet.

### Is it proven safe?

No. Nobody has proved these problems are hard. People have tried to break them and failed. The same is true of the maths we use today.

## 6. What each tool teaches

### Epicentre: the quantum attack itself

This is where you see Shor's algorithm run. Your browser pretends to be a small, perfect quantum computer and breaks a tiny RSA lock.

RSA is another lock used today. Its public number is two secret primes multiplied together, such as 35 = 5 × 7. Finding the primes opens it. That is easy for 35 and hopeless, by any known ordinary method, for numbers hundreds of digits long.

Shor's trick is to stop looking for the primes and look for a **rhythm**:

1. Pick a number, say 2, and keep multiplying it by itself, noting the remainder after dividing by 35. The remainders go 2, 4, 8, 16, 32, 29, 23, 11, 22, 9, 18, 1, and then repeat. The rhythm is 12 steps long.
2. For a huge number, that rhythm is far too long to find by counting. A quantum computer puts all the inputs into one mixed state, so the rhythm is present in it all at once.
3. You can't simply read it out, because reading gives you one random result. The quantum Fourier transform first makes the unhelpful results cancel out, so the one you get carries a clue to the rhythm.
4. Ordinary arithmetic turns the rhythm into the primes. Here, half of 12 is 6, and 2 to the power 6 is 64. The numbers either side are 63 and 65. 63 shares a 7 with 35, and 65 shares a 5.

It doesn't always work first time. The page shows the failed attempts too.

The page also lists what researchers think a real attack would need. In 2019 a leading estimate for RSA-2048 was 20 million qubits. An October 2026 paper says about 23,000, of a special kind nobody has built in such numbers. These are plans on paper, not machines, and they don't tell you a date.

### Museum: good maths, bad code

The maths can be fine while the program using it is broken. Nine stories:

| Exhibit | What went wrong | In everyday terms |
|---|---|---|
| **KyberSlash** | Dividing a secret number took a little longer for some values, so timing it leaked the key | Guessing a card from how long someone hesitates |
| **The Missing Tamper Check** | The program did not check for doctored messages, and its reactions leaked the key | Answering a letter without checking the seal |
| **The Original Dilithium Bug** | Each random number was used twice, so subtracting two values cancelled the disguise | Two people in the same mask are easy to compare |
| **Bad Dice** | The random numbers were not random enough | A 32-digit code where 30 digits are always zero |
| **The Check That Never Ran** | A safety limit was doubled by mistake, so nothing could ever fail it | A height limit taller than any vehicle |
| **Only the First 16 Megabytes** | A signing tool read the first 16 MB of a file, ignored the rest and reported success | A notary who stamps a contract after reading two thirds of it |
| **The Last 32 Bytes** | The tamper check skipped the last 32 of 1,568 bytes, and that small gap leaked the key | A guard who never checks the last two letters of your name |
| **The Lock That Was Zero** | A hybrid connection accepted a zero as one of its two secrets, so only one lock was working | An empty jar handed over as a secret ingredient |
| **One Character Too Many** | "Less than" became "less than or equal", so one signature could be written in several valid ways | Tickets "17" and "017" for the same coat |

In most of them, everything looked fine. Messages decrypted and signatures verified. **"It works" does not mean "it is safe".**

Some honest details: Bad Dice is our own variation inspired by real incidents. The Check That Never Ran and One Character Too Many did not let strangers forge signatures. In The Lock That Was Zero, the post-quantum lock still held. The 16 MB bug was in OpenSSL's command-line tool, not in its library.

### Simulator: why hybrid protection helps

**Hybrid** means using an old method and a new one together. The final key mixes both secrets, so an attacker must break both. If quantum computers break the old one, the new one holds. If the new one has a flaw, the old one still helps for now.

### Shaker: testing the tests

Programs come with automatic tests. But are the tests any good? Shaker plants a bug on purpose and runs them. If they fail, they caught it. If they still pass, you have found a blind spot. The general name is **mutation testing**.

It is like testing a smoke alarm with real smoke, not just checking that its light is on.

Our everyday tests caught 1 planted bug of 11. Adding tests built from the Museum's lessons caught all 11.

### Bunker: three locks from three makers

Bunker encrypts your files with a random **file key**. It then protects that key using three methods together: ML-KEM (lattice), HQC (codes) and X25519 (elliptic curve). Someone who steals only the vault must break all three.

You get three kinds of file:

- **Address:** share it. It lets people seal files for you.
- **Vault:** the encrypted files.
- **Key file:** opens your vaults, with your passphrase. Keep it away from them.

**Dropping an algorithm:** if one is broken one day, you can re-wrap the vault with the other two. That does not repair copies stolen earlier. They keep the protection they had.

**Its limits:** nobody independent has reviewed Bunker. Never use it for your only copy of anything.

## 7. What is real and what is a toy

| Part | Real or toy? |
|---|---|
| Museum, Simulator, and Shaker's demo | **Toy.** The numbers are deliberately tiny, so attacks finish in seconds. The key recoveries really happen, but only on the toys |
| Quantum computer in the Epicentre | **Real algorithm on simulated, perfect qubits.** It factors numbers up to 91. It has no use against real keys |
| Qubit estimates and the 73% figure | **Real published figures,** each with its source |
| Quantum computer in the Simulator | **Stand-in.** An ordinary search breaks the tiny curve. No quantum computing takes place |
| KyberSlash timing | **Simulated.** Browsers cannot measure such small differences reliably |
| Arena challenges | **Toy parameters or deliberate mistakes.** Quantum readings, timings and power traces are simulated |
| Shaker as a tool | **Real.** You can point it at real code |
| Bunker | **Real algorithms, experimental product** |

Nothing here can break real encryption.

## 8. Explaining it to someone else

**In one sentence:** CipherQuake is a hands-on lab that shows how quantum computers threaten today's encryption, and how its replacements can fail too.

**In thirty seconds:**

> A future quantum computer could break the way we agree on secret keys online. Someone can record traffic now and read it then. Replacements exist, but new code has bugs. CipherQuake lets you trigger real kinds of bugs safely, watch a recorded chat get cracked, test whether your tests would notice a flaw, and lock files with three kinds of maths at once.

**A five-minute demo:**

1. **Epicentre:** hide a number, run Shor's algorithm, and watch the lock open.
2. **Simulator:** record the chat, jump to Q-Day, and watch it get read. Replay with hybrid.
3. **Museum:** open The Missing Tamper Check. Run the broken version, then the correct one.
4. **Arena:** solve Old Shift live, in six lines of Python.
5. **Shaker:** point at 1 of 11, then 11 of 11.
6. **Bunker:** seal a file, open it, and drop an algorithm. Read the experimental warning aloud.

**Questions people will ask:**

- **Can quantum computers break encryption today?** Not real-world key sizes, as far as anyone has shown publicly.
- **When will they?** Nobody knows. Be wary of anyone who gives you a date.
- **Will all encryption break?** No. The main danger is to public-key methods such as RSA and elliptic curves.
- **Is post-quantum the same as quantum cryptography?** No. PQC runs on ordinary computers. Quantum cryptography needs special hardware.
- **Did you invent these algorithms?** No. Bunker uses other people's libraries. The toy versions, the demos and the way the parts are joined are this project's own.
- **Can I trust Bunker?** Not with anything that matters, until experts have reviewed it.
- **Are you the first to do this?** We don't claim that. Shaker credits earlier work.

**Do not say:** "unbreakable", "quantum-proof", "military-grade", or "this breaks real encryption". The first three promise too much, and the last is false.

## 9. Check yourself

Try answering before you open each one.

<details><summary>Why is it a problem now if the machine does not exist yet?</summary>

Traffic can be recorded today and decrypted later.
</details>

<details><summary>What hides the secret in lattice cryptography?</summary>

Small random errors added to a large set of equations.
</details>

<details><summary>How can a program with correct maths still leak its key?</summary>

Through timing, bad random numbers, missing checks or the way it reacts to doctored messages.
</details>

<details><summary>Why use an old method and a new one together?</summary>

An attacker has to break both.
</details>

<details><summary>What does it mean when a planted bug "survives"?</summary>

The tests still passed, so they have a blind spot.
</details>

<details><summary>Someone steals a vault, its key file and the passphrase. Do the three algorithms help?</summary>

No. They protect a vault that was stolen on its own.
</details>

## 10. Where to read next

| File | What it covers |
|---|---|
| [README.md](README.md) | How to run the project, and what is where |
| [DECISIONS.md](DECISIONS.md) | Why things were built this way |
| [RESEARCH_GAPS.md](RESEARCH_GAPS.md) | What we could not verify |
| [packages/shaker/README.md](packages/shaker/README.md) | Using Shaker on other code |
| [packages/bunker/THREAT_MODEL.md](packages/bunker/THREAT_MODEL.md) | What Bunker protects, and what it does not |
| [packages/bunker/FORMAT.md](packages/bunker/FORMAT.md) | The exact file layout. For specialists |

Each Museum exhibit also has an "Explain simply" button and links to its sources.
