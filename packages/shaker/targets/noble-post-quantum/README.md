# Adapter: ML-KEM in @noble/post-quantum

[@noble/post-quantum](https://github.com/paulmillr/noble-post-quantum) is MIT licensed, by Paul Miller. It is not included here. The config quotes the short lines it edits. It was written for version 0.8.1, commit `1b7216d835757011b6badfc428ffab1472cfe6f6`. On another version, Shaker stops if a line no longer matches.

```sh
git clone https://github.com/paulmillr/noble-post-quantum.git
cd noble-post-quantum
git checkout 1b7216d835757011b6badfc428ffab1472cfe6f6
git submodule update --init --depth 1     # test vectors, about 430 MB
npm ci --ignore-scripts
cd <this repository>
pnpm shake packages/shaker/targets/noble-post-quantum/shake.config.ts --target <path to noble-post-quantum> --html board.html
```

Expect a few minutes and a few hundred MB of temporary files per copy (`--jobs` sets the number of copies).

The planted bugs exist only in the temporary copy. They say something about the tests, not about the library's security.
