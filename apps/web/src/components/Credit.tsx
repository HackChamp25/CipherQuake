/** Who built the site. Change the credit here and nowhere else. */
const AUTHOR = { name: 'Akash Joshi', handle: '@HackChamp', url: 'https://akashjoshi.vercel.app/' }

export function Credit() {
  return (
    <a className="credit" href={AUTHOR.url} rel="author">
      <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 18h6l3-9 5 15 4-10 2 4h4" /></svg>
      <span><small>built by {AUTHOR.name}</small> <strong>{AUTHOR.handle}</strong></span>
    </a>
  )
}
