# CipherQuake

[![CI](https://github.com/HackChamp25/CipherQuake/actions/workflows/ci.yml/badge.svg)](https://github.com/HackChamp25/CipherQuake/actions/workflows/ci.yml)

**Feel the quantum shock before it hits.** Try it now: **[cipherquake.vercel.app](https://cipherquake.vercel.app)**

A future quantum computer could break the way we agree on secret keys online. Replacements exist, but new code has bugs. CipherQuake is a hands-on lab where you can see both problems for yourself, safely, in your browser.

![The CipherQuake home page: a chart recorder with a live trace, under the headline "Feel the quantum shock before it hits"](docs/home.png)

New to all this? Open **Start here** on the site for seven short lessons, or read [LEARN.md](LEARN.md). **Words** on the site explains the jargon.

| Station | What it does | Status |
| --- | --- | --- |
| Epicentre | Run Shor's algorithm on simulated qubits, break a tiny RSA lock, and compare published estimates for a real attack | Open |
| Museum | Explore real implementation bugs and trigger them safely | Open |
| Arena | 35 challenges where you write the attack yourself, from a first cipher to power traces | Open |
| Workbench | Six live experiments with the ideas behind the Arena: clocks, RSA, lattices, noise, fractions and timing | Open |
| Simulator | Record an encrypted chat, jump to a Q-Day you choose, watch it get cracked, then try hybrid protection | Open |
| Shaker | Plant bugs in crypto code and report which ones the tests miss | Open |
| Bunker | An experimental file vault that wraps one key with three different kinds of maths, and can drop one | Open, experimental |

> **Toy parameters: not real security.** Everything in `packages/toy-engine` is deliberately tiny and breakable. Never use it to protect anything. The attacks work only against these toys. They are not tools for real keys, real parameter sizes or live systems.

> **Bunker is EXPERIMENTAL: not independently reviewed.** It uses real algorithms from [established and less established libraries](packages/bunker/THREAT_MODEL.md#libraries). Don't use it for your only copy of anything.

![Shor's algorithm running in the Epicentre: evenly spaced spikes, the reading, and the two prime factors](docs/epicentre.png)

## Run it

The Arena's tests also need Python 3.8 or later. Without it they are skipped.

You need Node 22.18 or later and pnpm 12 (`npm install -g pnpm`, or put `corepack` in front of each command).

```sh
git clone https://github.com/HackChamp25/CipherQuake.git
cd CipherQuake
pnpm install
pnpm dev                 # development server

pnpm lint
pnpm typecheck
pnpm test                # unit tests
pnpm build               # static site in apps/web/dist
pnpm preview             # serve the build

pnpm --filter @cipherquake/web exec playwright install chromium firefox webkit   # once
pnpm build && pnpm e2e   # browser tests, run against the build
pnpm shake <config>      # plant bugs and test the tests, see packages/shaker
python packages/arena/make.py   # rebuild the Arena's challenges and downloads
pnpm measure             # re-measure toy failure rates (about 45 seconds)
```

The public site is [cipherquake.vercel.app](https://cipherquake.vercel.app). It is hosted on Vercel with the settings in `vercel.json`. To run the browser tests against a deployed copy, set `E2E_URL` to its address.

`apps/web/dist` works on any static host that serves it from the root of a domain. Each page gets its own HTML file, and there is a `404.html`.

## How it fits together

```
apps/web               Hub and the pages for every tool (Vite, React)
  src/seismo           The one needle: signal, recorder, status
  src/worker           Runs every demo and test off the main thread
  src/simulator        Chat, wiretap, attack and exposure arithmetic
  src/words.ts         The plain-language dictionary
  src/bunker           The vault's own worker, separate from the toy engine
packages/arena         Challenges, handouts and solutions in Python, spoilers included
packages/toy-engine    Toy KEM, signatures, curve, hybrid, file signer, seeded randomness
packages/quantum-lab   Simulated qubits, Shor's algorithm, TOY-RSA
packages/bug-library   One typed definition per bug, used by Museum and Shaker
packages/shaker        The cipherquake shake command and its targets
packages/bunker        The vault, its threat model and its file format
```

The toy engine takes its fragile pieces as parameters (`KemParts`, `SigParts`, `HybridParts`, `ToolParts`, `HintParts`): for example how to read a seed, round a bit, compare ciphertexts or check a norm. A bug replaces one piece and leaves the rest alone.

Each bug is also described as a one-place source edit (`find` and `replace`). A unit test applies that edit to a copy of the engine and checks that it behaves like the version in the Museum, so the Shaker can reuse it.

The Shaker page shows results recorded from real runs. After changing the toy engine, its Shaker tests or a mutation, refresh them with `node packages/shaker/scripts/record-toy-results.ts`. A unit test fails if you forget.

The needle moves only when something happens: a demo step, a test result, a change in your exposure plan, the button on the hub. The background hum is decorative.

There is no backend, no analytics and no request to another server while the site runs. Fonts are self-hosted, and the build adds a strict Content-Security-Policy. Source links go to outside sites, but only when you click them.

## Help keep it current

This project is built in the open, and the field moves quickly. New bugs, better estimates and clearer explanations are all welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to add an exhibit, update a figure or define a word.

- [Suggest an exhibit, correct a mistake or report a bug](https://github.com/HackChamp25/CipherQuake/issues/new/choose)
- [Report a security problem in private](SECURITY.md)
- [Why things are built this way](DECISIONS.md)
- [What we could not verify](RESEARCH_GAPS.md)

## Credits

Built by [Akash Joshi, @HackChamp](https://akashjoshi.vercel.app/), with Claude Code. Each exhibit credits the researchers who found the bug. Released under the [MIT licence](LICENSE).
