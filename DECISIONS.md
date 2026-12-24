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

**TOY-CURVE is built and tested but not used on the site yet.** It is for Phase 2.
