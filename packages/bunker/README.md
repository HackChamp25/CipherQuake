# Bunker

> **EXPERIMENTAL: not independently reviewed. Don't use it for your only copy of anything.**

A file vault. One file key is wrapped with secrets from ML-KEM-1024, HQC-5 and X25519 together, so a stolen vault stays shut unless all three are broken. You can re-wrap a vault without one of them.

- [THREAT_MODEL.md](THREAT_MODEL.md): what it protects, what it does not, and the audit status of every library
- [FORMAT.md](FORMAT.md): the three file formats, byte by byte

`src/about.ts` holds names and sizes and loads no cryptography. The web page uses that, and runs everything else in a Web Worker of its own. Nothing here imports the toy engine.

The keys in `test/fixtures/v1` are public. Never seal anything to them. `test/make-examples.ts` wrote them once and refuses to run again.
