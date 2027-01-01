# Contributing

Thank you for helping. You don't need to be a cryptographer. Clearer wording, corrections and translations of jargon are as welcome as code.

## Good places to start

- **Something confused you.** [Tell us where](https://github.com/HackChamp25/CipherQuake/issues/new/choose). That is a bug in our explanation.
- **A word is missing.** Add it to `apps/web/src/words.ts`.
- **A number is out of date.** See [Update the figures](#update-the-figures).
- **You know a real bug that belongs in the Museum.** See [Add an exhibit](#add-an-exhibit).

For anything large, open an issue first so we can agree on the shape before you spend a weekend on it.

## Set up

Follow [Run it](README.md#run-it) in the README. Before opening a pull request:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build && pnpm e2e
```

GitHub runs the same checks on Linux, Windows and macOS, and the browser tests in Chromium, Firefox and WebKit.

## Rules we don't bend

1. **Attacks work only against the toy engine.** No key recovery, forgery or exploit tools for real parameter sizes, live systems or other people's keys.
2. **No undisclosed flaws.** Exhibits cover bugs that are already public. Report new ones to the maintainers in private.
3. **Never invent a fact.** Every date, name, number and quote needs a source you have opened. If you can't verify it, leave it out and note it in [RESEARCH_GAPS.md](RESEARCH_GAPS.md).
4. **Write original snippets** and mark them as simplified. Don't paste from the affected project.
5. **Demos compute their results.** Nothing is faked, and anything simulated says so.
6. **The site talks to no other server.** No analytics, no remote fonts, no live data.
7. **Bunker uses established libraries only,** pinned to exact versions, never the toy engine. Changes to its file format need a new version number and must still open the old test vaults.
8. **It works for everyone.** Keyboard, screen readers, reduced motion, small phones. Never colour alone.

Write plainly. No hype, no "unbreakable", no scare stories. Record choices that someone may question later in [DECISIONS.md](DECISIONS.md).

## Add an exhibit

1. Create `packages/bug-library/src/bugs/<id>.ts` exporting a `BugEntry`. The type lists everything it needs.
2. If the bug lives somewhere the engine cannot swap yet, add a piece to one of the engine's parts (`KemParts`, `SigParts`, `HybridParts`, `ToolParts`, `HintParts`), or add a new one to `Subject`. Then add an ordinary test for it to Shaker's everyday suite and one that catches your bug to the thorough suite.
3. Write the demo so it computes its result. It must succeed on the broken version and fail on the correct one, for any seed.
4. Provide at least two tests that catch the bug and two plausible ones that miss it, each with an explanation.
5. Give every paragraph of history a source.
6. Add the entry to `src/index.ts` and create `test/<id>.test.ts` with the one-line `exhibitSuite('<id>')` call.
7. Run `node packages/shaker/scripts/record-toy-results.ts`, so the Shaker page includes the new bug.
8. Search the site, docs and browser tests for "nine", "of 9" and "of 11". Some sentences count the exhibits or planted bugs.

## Add an Arena challenge

1. Write `packages/arena/handouts/<id>/challenge.py` with a `make(flag, rng)` function that returns everything the player receives. Plain Python only. Set `era`, and `bench` if a Workbench experiment fits. Use toy parameters or a deliberate mistake, and say so when data is simulated.
2. Write `packages/arena/solutions/<id>.py`. It may use only the handout and the toolkit, and must print the flag.
3. Add a flag to `packages/arena/make.py` and an entry to `packages/arena/src/challenges.ts`, then run `python packages/arena/make.py <id>`.
4. Try other random seeds. A challenge that depends on luck is a bad challenge.
5. `arena.test.ts` expects seven challenges per level, and some texts say "thirty-five" or "35". Update them.

## Update the figures

The qubit estimates and the Cloudflare share are in `apps/web/src/pages/Epicentre.tsx`, each with its source. Open the source, change the number, then update the date in the note under the source list.

## Be decent

Be kind and assume good faith. Criticise ideas, not people. Harassment and discrimination are not welcome, and maintainers may remove comments or block people who bring them. To report abuse in private, use GitHub's "Report content" menu.

## Licence

By contributing you agree that your work is released under the [MIT licence](LICENSE).
