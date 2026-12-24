import { bugs } from '@cipherquake/bug-library'

/** Every page that exists. The build writes one HTML file for each. */
export const pages: { path: string; title: string; description: string }[] = [
  { path: '/', title: 'CipherQuake', description: 'Feel the quantum shock before it hits. A seismology lab for post-quantum cryptography.' },
  { path: '/museum', title: 'Museum | CipherQuake', description: 'Five real post-quantum implementation bugs you can trigger safely.' },
  ...bugs.map((b) => ({ path: `/museum/${b.id}`, title: `${b.title} | CipherQuake`, description: b.summary })),
]
