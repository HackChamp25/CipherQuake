# Shaker

Plants bugs in a temporary copy of your code, one at a time, runs your tests, and reports the bugs they miss.

```sh
pnpm shake packages/shaker/targets/toy/everyday.config.ts --html board.html --json board.json
pnpm exec cipherquake shake <config> --help
```

It needs Node 22.18 or later and is not published as a package. **It runs the commands in the config with your permissions.** The copy protects your source files from accidents. It is not a sandbox. Only shake code you trust.

## Results

| Result | Meaning | In the score? |
| --- | --- | --- |
| Killed | A test failed, so the bug was caught | Yes |
| Survived | Every test passed with the bug in place | Yes |
| Timed out | A command ran past the limit | No |
| Build failed | The mutant did not build, so no test ran | No |
| Possibly equivalent | Survived, and the author gave a reason why it may not change behaviour | No |

A survivor is a gap in the tests, not a flaw in the code being tested. If you ever do find what looks like a real flaw in someone's library, tell its maintainers privately first.

Exit codes: 0 no survivors, 1 at least one survivor, 2 the run could not be trusted.

## How it stays honest

- The build runs first for every mutant, so code that does not compile is never counted as caught. Without a `build` command, the report warns about this.
- The unmodified code must pass before any bug is planted, and again at the end in every copy. That exposes flaky tests and leftovers.
- Each edit must match exactly one place. All edits are checked before anything runs.
- Links are copied as real files. The original files are hashed before and after.
- A timeout stops the whole process tree.

## Write a config

A `.ts`, `.js` or `.json` file. The types in `src/types.ts` describe every field, and `targets/` has working examples. `{node}` stands for the Node binary and `{config}` for the config's folder. No shell is involved, so call scripts through `{node}` rather than `npm`.

## Prior work

Mutation testing is an old idea. [Crucible](https://www.symbolic.software/blog/2026-03-23-crucible/) by Symbolic Software supplies conformance tests for ML-KEM and ML-DSA, built from bug classes found in audits. [arXiv:2611.25339](https://arxiv.org/abs/2611.25339) measures how many planted faults the tests of post-quantum hardware miss.
