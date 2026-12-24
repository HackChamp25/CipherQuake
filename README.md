# CipherQuake

**Feel the quantum shock before it hits.**

CipherQuake is a seismology lab for post-quantum cryptography (PQC). It has five tools under one roof.

New to cryptography? Start with [LEARN.md](LEARN.md).

| Station | What it does | Status |
| --- | --- | --- |
| Epicentre | Run Shor's algorithm on simulated qubits, break a tiny RSA lock, and compare published estimates for a real attack | Open |
| Museum | Explore real implementation bugs and trigger them safely | Open |
| Simulator | Record an encrypted chat, jump to a Q-Day you choose, watch it get cracked, then try hybrid protection | Open |
| Shaker | Plant bugs in crypto code and report which ones the tests miss | Open |
| Bunker | An experimental file vault that wraps one key with three different kinds of maths, and can drop one | Open, experimental |

> **Toy parameters: not real security.** Everything in `packages/toy-engine` is deliberately tiny and breakable. Never use it to protect anything. The attacks work only against these toys. They are not tools for real keys, real parameter sizes or live systems.

> **Bunker is EXPERIMENTAL: not independently reviewed.** It uses real algorithms from [established and less established libraries](packages/bunker/THREAT_MODEL.md#libraries). Don't use it for your only copy of anything.

## Run it

You need Node 22.18 or later and pnpm 12 (`npm install -g pnpm`, or put `corepack` in front of each command).

```sh
pnpm install
pnpm dev                 # development server

pnpm lint
pnpm typecheck
pnpm test                # unit tests
pnpm build               # static site in apps/web/dist
pnpm preview             # serve the build

pnpm --filter @cipherquake/web exec playwright install chromium   # once
pnpm build && pnpm e2e   # browser tests, run against the build
pnpm shake <config>      # plant bugs and test the tests, see packages/shaker
pnpm measure             # re-measure toy failure rates (about 30 seconds)
```

`apps/web/dist` works on any static host that serves it from the root of a domain. Each page gets its own HTML file, and there is a `404.html`.

## How it fits together

```
apps/web               Hub and the pages for all five tools (Vite, React)
  src/seismo           The one needle: signal, recorder, status
  src/worker           Runs every demo and test off the main thread
  src/simulator        Chat, wiretap, attack and exposure arithmetic
  src/bunker           The vault's own worker, separate from the toy engine
packages/toy-engine    TOY-KEM, TOY-SIG, TOY-CURVE, seeded randomness
packages/quantum-lab   Simulated qubits, Shor's algorithm, TOY-RSA
packages/bug-library   One typed definition per bug, used by Museum and Shaker
packages/shaker        The cipherquake shake command and its targets
packages/bunker        The vault, its threat model and its file format
```

The toy engine takes its fragile pieces as parameters (`KemParts`, `SigParts`): how to read a seed, round a bit, compare ciphertexts, unpack a mask, check a norm. A bug replaces one piece and leaves the rest alone.

Each bug is also described as a one-place source edit (`find` and `replace`). A unit test applies that edit to a copy of the engine and checks that it behaves like the version in the Museum, so the Shaker can reuse it.

The Shaker page shows results recorded from real runs. After changing the toy engine, its Shaker tests or a mutation, refresh them with `node packages/shaker/scripts/record-toy-results.ts`. A unit test fails if you forget.

The needle moves only when something happens: a demo step, a test result, a change in your exposure plan, the button on the hub. The background hum is decorative.

There is no backend, no analytics and no request to another server while the site runs. Fonts are self-hosted, and the build adds a strict Content-Security-Policy. Source links go to outside sites, but only when you click them.

## Update the figures

The qubit estimates and the Cloudflare share are written into `apps/web/src/pages/Epicentre.tsx`, each with its source. The site never fetches them live. Check the source before changing a number, and update the date in the note under the list.

The "built by" credit is in `apps/web/src/components/Credit.tsx`.

## Add an exhibit

1. Create `packages/bug-library/src/bugs/<id>.ts` exporting a `BugEntry`. The type lists everything it needs.
2. If the bug lives somewhere the engine cannot swap yet, add a piece to `KemParts` or `SigParts`.
3. Write the demo so it computes its result. It must succeed on the broken version and fail on the correct one, for any seed.
4. Provide at least two tests that catch the bug and two plausible ones that miss it, each with an explanation.
5. Give every paragraph of history a source. If you cannot verify something, leave it out and note it in `RESEARCH_GAPS.md`.
6. Write original snippets. Do not paste from the affected project.
7. Add the entry to `src/index.ts` and create `test/<id>.test.ts` with the one-line `exhibitSuite('<id>')` call.

The route, catalogue entry, static page and browser tests follow automatically.

## Prior work

CipherQuake builds on ideas other people had first:

- [KyberSlash](https://kyberslash.cr.yp.to/) by Bernstein, Bhargavan, Bhasin, Chattopadhyay, Chia, Kannwischer, Kiefer, Paiva, Ravi and Tamvada.
- [Exploiting ML-DSA bugs](https://cr.yp.to/papers/mldsa-20260601.pdf) by D. J. Bernstein, which explains how such bugs pass common tests.
- [Crucible](https://www.symbolic.software/blog/2026-03-23-crucible/) by Symbolic Software, a conformance suite built from bug classes found in real audits.
- [arXiv 2611.25339](https://arxiv.org/abs/2611.25339) by Park, Kim, Kim, Cho and Cha, which uses mutants to measure what tests and reviews miss in PQC hardware.

## Licence

MIT. Fonts (Sofia Sans, B612, Fira Mono) are under the SIL Open Font License 1.1.
