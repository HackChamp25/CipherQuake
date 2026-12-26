import {
  SeededRng, TOY_TOOL, createToySig, createToyTool, verifyWholeFile,
} from '@cipherquake/toy-engine'
import { fail, pass } from '../lab.ts'
import type { BugEntry } from '../types.ts'

const LIMIT = TOY_TOOL.bufferBytes

/** The bug: keep what fits and say nothing about the rest. */
const loadWhatFits = (file: Uint8Array): Uint8Array => file.subarray(0, LIMIT)

const bytes = (text: string) => new TextEncoder().encode(text)
const refuses = (action: () => unknown): boolean => {
  try { action(); return false } catch { return true }
}
const size = (n: number) => `${n.toLocaleString('en-GB')} bytes`

export const bigFile: BugEntry = {
  id: 'big-file',
  title: 'Only the First 16 Megabytes',
  tagline: 'A signature that quietly stopped reading.',
  year: 2026,
  when: 'Reported December 2025, fixed 27 January 2026',
  affected: ['OpenSSL 3.5.0 to 3.5.4 and 3.6.0, only the “openssl dgst” command'],
  severity: { level: 'Moderate', basis: 'CVE-2025-15469 is scored 5.5 (Medium). OpenSSL itself rates it Low. Only the command-line tool was affected.' },
  summary:
    'A tool that signs files had a 16 MB buffer. Give it a bigger file and it signed the first 16 MB, ignored the rest and reported success. Anyone could then change the end of the file, and the same tool would still call the signature good.',
  technical:
    'One-shot algorithms such as ML-DSA and Ed25519 were given the whole message from a fixed-size buffer. Input past the limit was dropped without an error, on both the signing and the verifying side, so trailing data was never authenticated.',
  story: [
    {
      text: 'Some signature methods, including the new ML-DSA, were handed the whole file at once by OpenSSL’s “dgst” command. It loaded the file into memory first, with a limit of 16 MB.',
      sources: ['advisory'],
    },
    {
      text: 'Past that limit it kept the first 16 MB and carried on without a word. The documentation promised an error. The signature looked normal, and the end of the file was not covered by it.',
      sources: ['advisory'],
    },
    {
      text: 'Stanislav Fort of Aisle Research reported it on 13 December 2025 and Viktor Dukhovni wrote the fix. It became CVE-2025-15469, published on 27 January 2026.',
      sources: ['advisory', 'cve'],
    },
    {
      text: 'The library was fine. A program using it to check the full file would reject the signature. The danger was signing and checking with the same faulty command, because it made the same mistake twice and agreed with itself.',
      sources: ['advisory'],
    },
  ],
  code: {
    language: 'TypeScript, simplified',
    correct: {
      code: `const LIMIT = 16 * 1024 * 1024

function loadFile(file) {
  if (file.length > LIMIT)
    throw new Error('File is too large')
  return file
}`,
      highlight: [4, 5, 6],
    },
    broken: {
      code: `const LIMIT = 16 * 1024 * 1024

function loadFile(file) {
  // keep whatever fits

  return file.subarray(0, LIMIT)
}`,
      highlight: [4, 6],
    },
    simple:
      'You ask a notary to certify a 300-page contract. They read the first 200 pages, get tired, and stamp it. Nobody tells you. Someone swaps page 250, and the same notary confirms that the stamp is genuine.',
    technical:
      'The real fix also refuses: it reports an error when input is longer than the buffer. The toy tool uses 16 KB instead of 16 MB, about a thousand times smaller, so the demo does not have to make a huge file.',
  },
  mutation: {
    description: 'Silently cut files off at the buffer limit',
    file: 'toy-tool.ts',
    find: "  if (file.length > TOY_TOOL.bufferBytes) throw new Error('File is too large to sign in one go')\n  return file\n",
    replace: '  return file.subarray(0, TOY_TOOL.bufferBytes)\n',
    apply: (s) => ({ ...s, tool: { loadFile: loadWhatFits } }),
  },
  demo: {
    setup:
      'A station signs its nightly log with a command-line tool. The log is a little larger than the tool’s 16 KB buffer, and the important order is on the last line. You can change the file, but you do not have the signing key.',
    runLabel: 'Change the last line',
    run(subject, seed, emit) {
      const rng = new SeededRng(`big-file/${seed}`)
      const tool = createToyTool(subject.tool)
      const { pk, sk } = createToySig().keygen(rng)
      const readings = Array.from({ length: 700 }, (_, i) => `${String(i).padStart(4, '0')} depth ${(rng.float() * 30).toFixed(3)} km ok\n`).join('')
      const file = bytes(`${readings}ORDER: keep the dam gates shut\n`)
      const forged = bytes(`${readings}ORDER: open all the dam gates\n`)

      let signature = null
      try { signature = tool.signFile(sk, file, rng) } catch { /* The correct tool refuses. */ }

      if (!signature) {
        emit({
          title: 'The station signs its log',
          detail: `The log is ${size(file.length)}. The tool stops with an error: the file is too large to sign in one go.`,
          tremor: 'calm',
        })
        const cut = LIMIT
        const [first, second] = [file.subarray(0, cut), file.subarray(cut)]
        const signatures = [first, second].map((part) => tool.signFile(sk, part, rng))
        emit({
          title: 'The station splits the file',
          detail: `Because it was told, it can do something about it. It signs two parts, of ${size(first.length)} and ${size(second.length)}.`,
          tremor: 'calm',
        })
        const accepted = tool.verifyFile(pk, forged.subarray(cut), signatures[1]!)
        emit({
          title: 'You change the last line',
          detail: accepted ? 'The second signature still passes.' : 'The second signature no longer matches. The change is caught.',
          tremor: accepted ? 'quake' : 'calm',
        })
        return {
          attackSucceeded: accepted,
          headline: accepted ? 'The dam gates open' : 'The dam gates stay shut',
          detail: 'An error message is not a failure of the tool. It is the tool doing its job.',
          facts: [
            { label: 'File size', value: size(file.length) },
            { label: 'Bytes signed', value: `${file.length.toLocaleString('en-GB')} (all)` },
            { label: 'Your change', value: accepted ? 'Accepted' : 'Rejected' },
          ],
        }
      }

      const unread = file.length - LIMIT
      emit({
        title: 'The station signs its log',
        detail: `The log is ${size(file.length)}. The tool reports success. It does not mention the ${size(unread)} it never read.`,
        tremor: 'calm',
      })
      const whole = verifyWholeFile(pk, file, signature)
      emit({
        title: 'Check it with a different program',
        detail: `A program that reads the whole file ${whole ? 'accepts' : 'rejects'} the station’s own, untouched log. That is the clue, but nobody here uses a second program.`,
        tremor: whole ? 'calm' : 'tremor',
      })
      const accepted = tool.verifyFile(pk, forged, signature)
      emit({
        title: 'You change the last line',
        detail: `“Keep the dam gates shut” becomes “open all the dam gates”. The station’s tool says the signature is ${accepted ? 'good' : 'bad'}.`,
        tremor: accepted ? 'quake' : 'calm',
      })
      return {
        attackSucceeded: accepted,
        headline: accepted ? 'The dam gates open' : 'The dam gates stay shut',
        detail: 'You broke no cryptography. The signature is valid, for the part of the file that somebody read.',
        facts: [
          { label: 'File size', value: size(file.length) },
          { label: 'Bytes signed', value: LIMIT.toLocaleString('en-GB') },
          { label: 'Your change', value: accepted ? 'Accepted' : 'Rejected' },
        ],
      }
    },
  },
  tests: [
    {
      id: 'small-files',
      name: 'Sign and check small files',
      description: 'Sign 20 files of up to 2,000 bytes and check every signature.',
      detects: false,
      why: 'Every file fits in the buffer, so the limit never matters. Test files are usually small, because small files are convenient.',
      run(subject) {
        const tool = createToyTool(subject.tool)
        const rng = new SeededRng('big-small')
        const { pk, sk } = createToySig().keygen(rng)
        for (let i = 1; i <= 20; i++) {
          const file = rng.read(i * 100)
          if (!tool.verifyFile(pk, file, tool.signFile(sk, file, rng))) return fail(`File ${i} was rejected.`)
        }
        return pass('20 out of 20 files verify.')
      },
    },
    {
      id: 'tamper-small',
      name: 'Tamper with small files',
      description: 'Change the last byte of 20 small signed files. All must be rejected.',
      detects: false,
      why: 'Right idea, wrong size. It even changes the last byte. The bug only exists beyond a limit that this test never reaches.',
      run(subject) {
        const tool = createToyTool(subject.tool)
        const rng = new SeededRng('big-tamper')
        const { pk, sk } = createToySig().keygen(rng)
        for (let i = 1; i <= 20; i++) {
          const file = rng.read(i * 100)
          const signature = tool.signFile(sk, file, rng)
          file[file.length - 1]! ^= 1
          if (tool.verifyFile(pk, file, signature)) return fail(`Changed file ${i} was accepted.`)
        }
        return pass('20 out of 20 changed files are rejected.')
      },
    },
    {
      id: 'one-too-many',
      name: 'Go one byte past the limit',
      description: 'A file of exactly 16,384 bytes must be signed. One byte more must give an error.',
      detects: true,
      why: 'Limits break at the edge, so test both sides of it. This also checks the promise in the manual: too large means an error, not a shrug.',
      run(subject) {
        const tool = createToyTool(subject.tool)
        const rng = new SeededRng('big-edge')
        const { sk } = createToySig().keygen(rng)
        if (refuses(() => tool.signFile(sk, new Uint8Array(LIMIT), rng))) return fail('A file that exactly fits was refused.')
        return refuses(() => tool.signFile(sk, new Uint8Array(LIMIT + 1), rng))
          ? pass('16,384 bytes are signed. 16,385 give an error.')
          : fail('16,385 bytes were “signed” without complaint.')
      },
    },
    {
      id: 'tamper-large',
      name: 'Tamper with a large file',
      description: 'Sign a 40,000-byte file and change its last byte. The change must not go unnoticed.',
      detects: true,
      why: 'The same tamper test as before, at a realistic size. Refusing to sign the file also counts as a pass, because then nobody is misled.',
      run(subject) {
        const tool = createToyTool(subject.tool)
        const rng = new SeededRng('big-large')
        const { pk, sk } = createToySig().keygen(rng)
        const file = rng.read(40_000)
        try {
          const signature = tool.signFile(sk, file, rng)
          file[file.length - 1]! ^= 1
          return tool.verifyFile(pk, file, signature)
            ? fail('The last byte changed and the signature still passed.')
            : pass('The change was noticed.')
        } catch {
          return pass('The tool refused the file with an error.')
        }
      },
    },
  ],
  fix: {
    text: 'If you cannot process all of the input, say so and stop. OpenSSL 3.5.5 and 3.6.1 report an error instead of cutting the file short.',
    sources: ['advisory', 'commit'],
  },
  takeaway: 'Test with input bigger than you think anyone will use. Silence is the worst way to fail.',
  sources: [
    { id: 'advisory', title: 'OpenSSL Security Advisory (27 January 2026)', url: 'https://openssl-library.org/news/secadv/20260127.txt' },
    { id: 'cve', title: 'CVE-2025-15469', url: 'https://www.cve.org/CVERecord?id=CVE-2025-15469' },
    { id: 'commit', title: 'OpenSSL commit a7936fa, “Report truncation in oneshot openssl dgst -sign”', url: 'https://github.com/openssl/openssl/commit/a7936fa4bd23c906e1955a16a0a0ab39a4953a61' },
  ],
}
