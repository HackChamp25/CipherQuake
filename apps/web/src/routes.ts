import { challenges } from '@cipherquake/arena'
import { bugs } from '@cipherquake/bug-library'

/** Every page that exists. The build writes one HTML file for each. */
export const pages: { path: string; title: string; description: string }[] = [
  { path: '/', title: 'CipherQuake', description: 'Feel the quantum shock before it hits. A seismology lab for post-quantum cryptography.' },
  { path: '/start', title: 'Start here | CipherQuake', description: 'Post-quantum cryptography from zero, in seven short lessons you can play with.' },
  { path: '/words', title: 'Words | CipherQuake', description: 'The technical words of post-quantum cryptography, in plain language.' },
  { path: '/epicentre', title: 'Epicentre | CipherQuake', description: 'Run Shor’s algorithm on simulated qubits, break a tiny lock, and see how far away a dangerous machine is.' },
  { path: '/simulator', title: 'Simulator | CipherQuake', description: 'Record an encrypted chat, jump to Q-Day, crack it, then replay it with hybrid protection.' },
  { path: '/shaker', title: 'Shaker | CipherQuake', description: 'Plant bugs in cryptographic code, one at a time, and see which ones the tests miss.' },
  { path: '/bunker', title: 'Bunker | CipherQuake', description: 'An experimental file vault that wraps one key with lattice, code-based and elliptic-curve secrets.' },
  { path: '/museum', title: 'Museum | CipherQuake', description: 'Nine kinds of real implementation bug in post-quantum code that you can trigger safely.' },
  ...bugs.map((b) => ({ path: `/museum/${b.id}`, title: `${b.title} | CipherQuake`, description: b.summary })),
  { path: '/workbench', title: 'Workbench | CipherQuake', description: 'Six live experiments: clock arithmetic, RSA, lattices, noise, continued fractions and timing.' },
  { path: '/arena', title: 'Arena | CipherQuake', description: 'Thirty-five locks to break yourself, from a first cipher to lattice signatures and power traces.' },
  ...challenges.map((c) => ({ path: `/arena/${c.id}`, title: `${c.title} | CipherQuake`, description: `${c.level} challenge. ${c.tagline}` })),
]
