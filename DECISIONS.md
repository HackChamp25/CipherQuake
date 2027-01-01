# Decisions

## Phase 1

**TypeScript 6.0, not 7.1.** typescript-eslint 8.77 supports TypeScript below 6.1. Revisit when it catches up.

**ESLint 10 without the JSX accessibility plugin.** That plugin stops at ESLint 9. Accessibility is checked with axe in Playwright on every page instead.

**SHAKE256 comes from `@noble/hashes`.** The lesson is the lattice code, not Keccak. It is the toy engine's only dependency.

**The toy engine takes its breakable parts as arguments.** The alternative was a second, broken copy of each scheme, which would drift. A test proves each swapped part matches its source mutation.

**The toys are simplified in stated ways.** TOY-KEM has no ciphertext compression, so the exhibit covers KyberSlash1-style division but not KyberSlash2. TOY-SIG publishes all of t and has no hints, so the toy attack recovers the whole key. In real ML-DSA the equivalent attack recovers part of the key, which is enough to forge.

**KyberSlash uses an invented cost model.** Division costs 10 cycles plus 2 per bit of numerator. The station's work is run once per distinct input and noise is drawn 900 times, which gives the same statistics as repeating identical work. The screen says the clock is simulated.

**The Missing Tamper Check cites two real CVEs.** liboqs HQC (CVE-2024-54137) and wolfSSL ML-KEM (CVE-2026-6330). The brief named no incident, and these are the closest verified matches.

**Bad Dice is a toy variation, not a replay.** No verified PQC incident of weak key generation turned up. The exhibit cites the nearest real one (CIRCL, shared secrets), the 2008 Debian precedent and Bernstein's warning, and says plainly that its demo is not the CIRCL bug.

**The Check That Never Ran shows disagreement, not forgery.** That is the impact the reporter and the fix describe.

**Severity is our reading.** Each rating shows its basis, and CVSS scores are quoted where they exist.

**ESLint catches the 2017 Dilithium bug.** `no-useless-assignment` flags our replica. The rule is disabled on that one line, and the exhibit mentions it.

**An exhibit is complete when you have broken the broken version and run a test that catches it.** Trying the correct version is encouraged but not required.

**Demos compute at once and reveal at reading speed.** Most finish in under 0.3 seconds. With reduced motion, everything appears immediately.

**Ordinary URLs, one HTML file per page.** Deep links work on any static host, with no hash routing.

**Fonts: Sofia Sans Extra Condensed, B612, Fira Mono.** B612 was designed for aircraft cockpits. Its monospace sibling was dropped because its parentheses look like square brackets in code.

## Phase 2: Simulator

**Eve's code receives only the tape.** The attack function takes public points, the lattice handshake and ciphertexts. No secret is in its input type.

**A classical search stands in for Shor's algorithm.** Baby-step giant-step really recovers the toy private number. The page says it is a stand-in and would be hopeless against a real curve.

**In hybrid mode Eve attacks only the curve.** She tries three obvious shortcuts around the lattice secret and fails. This does not prove the toy lattice strong: its 32-bit messages can be brute-forced, and the page says so.

**The hybrid key hashes both secrets with the whole handshake.** This follows the idea in NIST SP 800-227, section 4.6. It is a toy, not an approved combiner.

**Keys are the same on every visit.** A fixed seed lets the hybrid replay reuse the same curve keys, so only the protection changes.

**Q-Day starts at 15 years, the middle of the slider.** It is not a forecast, and the page says so. Migration is assumed to start this year.

## Phase 3: Shaker

**The real library is @noble/post-quantum.** It is MIT licensed, runs in Node with no compiler, and has a strong test suite. The other candidate needed Deno and a much larger download.

**The adapter ships without the library or its results.** The user downloads the library. Publishing how a named project's tests scored is the owner's decision, so the site shows only the toy engine.

**Only killed and survived count in the score.** Timeouts and build failures are unclear, and possibly equivalent mutants are not the tests' fault.

**"Possibly equivalent" is a claim by the mutation's author, with a reason.** Shaker cannot prove equivalence. The label applies only if the mutant survives.

**One copy per worker, reused.** A fresh copy per mutant would be cleaner but slow. Instead the edit is undone each time and the unmodified code must pass again at the end.

**Exit code 1 only for survivors.** Timeouts and build failures are shown but do not fail the run.

**Exhibit links in the HTML report point to the public site by default.** `--museum` changes the address.

**The site's kill board is recorded, not live.** Browsers cannot run a test suite in a folder. A unit test repeats the runs and compares.

**Node 22.18 is the minimum.** It is the first 22.x release that runs TypeScript files without a flag.

## Phase 4: Bunker

**HQC, not Classic McEliece.** Germany's BSI advised against Classic McEliece for new projects in September 2026, and liboqs 0.17.0 turned it off by default. The owner approved HQC through `@webpqc/hqc`, which is new and unaudited, after seeing the alternatives.

**Exact versions, no ranges.** An update to a cryptography library should be a decision.

**Dropping re-wraps the same file key.** The encrypted contents are copied unchanged. This is safe because a vault is never edited.

**At least two algorithms always remain.** Any two include a post-quantum one.

**The passphrase protects the key file, not the vault.** Otherwise a weak passphrase would undercut all three algorithms for anyone who stole only the vault.

**scrypt, not Argon2id.** The Cure53 report on the hashing library discusses scrypt, and it runs in about a third of a second without WebAssembly, so the Content-Security-Policy stays strict.

**New keys must be saved before sealing to them.** Otherwise it is easy to make a vault nobody can open.

**The page suggests a random passphrase and shows it.** Hiding it would invite typos that lock people out.

**Bunker has its own worker.** Real and toy cryptography never share a process, and leaving the page ends it.

**The recorder label changes on this page.** "Toy parameters" would be false there.

## Epicentre: the quantum lab

**Simulate the qubits, not the story.** Every amplitude is calculated and each reading is drawn at random, so runs differ and some attempts fail. The page lists the failures.

**21 qubits is the limit, and 91 the largest number.** That is 32 MiB of amplitudes and about 0.3 seconds per attempt. The function refuses anything larger. It is no use against real keys: every extra qubit doubles the memory.

**The multiplication is one step.** A real machine needs many small gates. The page says so. Fourier transform and Hadamard gates are applied one by one.

**Real data is written in, not fetched.** The site promises no requests to other servers. Each figure links to its source.

**Estimates are shown as separate groups, not a trend line.** They assume different hardware, so joining them would suggest a forecast.

**The credit shows a name, a handle and a link the owner chose.** No email address appears anywhere on the site.

## Arena

**Players write the attack in Python on their own computer.** The site's strict Content-Security-Policy does not run visitors' code, and plain Python needs nothing installed.

**Recorded data, no live servers.** Timings, failures and signatures come as files. The site keeps its promise of having no server.

**Flags are for learning, not for ranking.** The site holds only their hashes, but the repository is public and includes every solution. So there is no leaderboard.

**Every challenge has a tested solution.** The tests run each one from its handout and check the flag. CI fails if Python is missing.

**Simulated data says so.** That covers the quantum readings, the timings and the power traces.

**Statistical challenges were tried with other seeds.** The first version of Only the Failures could not be solved with one of them, so its signal was made stronger.

**Every download has a file to start from.** The tests run it for each challenge.

**The Workbench is a page, not a seventh station.** It supports the Arena. Its sums run in the page, with fixed seeds, so the same setting always gives the same result.

**LLL is supplied, in exact integers.** The lesson is how to build the lattice. Exact arithmetic is slower but avoids rounding surprises.

## Going public

**Two beginner pages.** Start here is a path in order. Words is for looking things up. The nav drops Stations, because the wordmark already leads home.

**One in-order guide on the site, a longer one in the repository.** `LEARN.md` goes deeper and works without running anything.

**Four browser set-ups.** Chromium desktop and mobile, Firefox and WebKit. WebKit is the engine behind Safari, not Safari itself.

**GitHub Actions are pinned to exact commits.** A tag can be moved, a commit cannot.

**Dependency updates arrive monthly in one group,** except Bunker's cryptography libraries, which each get their own pull request.

**Hosted on Vercel, as plain files.** No Vercel analytics or functions. The host adds headers that a page cannot set for itself, such as the one that stops other sites framing it.

**TypeScript stays on 6 for now.** typescript-eslint does not support version 7 yet.

## Four more exhibits

**All four are public and fixed.** Each cites the vendor's or the maintainers' advisory, a CVE record or the fixing commit. We did not test the affected libraries ourselves.

**Severity follows the published score.** Our label says High or Moderate, and the page gives the CVSS number. For OpenSSL we also give its own, lower rating.

**New toy schemes, not changes to old ones.** Hybrid, file signing and hints live in their own files, so the first five exhibits behave as before. TOY-HINT signs with TOY-SIG and adds the compressed key and hints on top.

**The file limit is 16 KB, not 16 MB.** The mistake is the same and the demo stays quick. The page says so.

**The Last 32 Bytes solves equations.** Two unprotected numbers per message give two exact equations about the secret, and 64 are enough. The toy does not compress its messages, so this does not carry over to real ML-KEM. The published attack works differently.

**We hand over the lattice secret in The Lock That Was Zero.** It stands for the bad day hybrid protection exists for. The page says that nobody has publicly broken ML-KEM.

**One test uses a chosen run.** Twenty random changes miss the gap in The Last 32 Bytes about two times in three. The Museum shows a fixed run that misses, and says so.
