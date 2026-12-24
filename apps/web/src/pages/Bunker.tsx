import { ALGORITHM_INFO, MIN_PASSPHRASE, suggestPassphrase, type AlgorithmId } from '@cipherquake/bunker/about'
import type { Source } from '@cipherquake/bug-library'
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react'
import { runJob, stop } from '../bunker/client.ts'
import type { MadeKeys, Opened } from '../bunker/protocol.ts'
import { Cites, SourceList } from '../components/Sources.tsx'
import { Strata } from '../components/Strata.tsx'
import { report } from '../seismo/station.ts'

const sources: Source[] = [
  { id: 'sp227', title: 'NIST SP 800-227, section 4.6 (September 2025)', url: 'https://csrc.nist.gov/pubs/sp/800/227/final' },
  { id: 'bsi', title: 'BSI, “Notes on recent developments concerning Classic McEliece” (29 September 2026)', url: 'https://www.bsi.bund.de/SharedDocs/Downloads/EN/BSI/Crypto/Notes_Classic_McEliece.pdf?__blob=publicationFile&v=2' },
  { id: 'hqc', title: 'HQC specification, version 5.1 (9 November 2026)', url: 'https://pqc-hqc.org/resources.html' },
  { id: 'nist', title: 'NIST, Post-Quantum Cryptography project', url: 'https://csrc.nist.gov/projects/post-quantum-cryptography' },
]

const LIBRARIES = [
  { name: '@noble/post-quantum', version: '0.8.1', use: 'ML-KEM-1024', audit: 'None. Checked only by its own authors' },
  { name: '@webpqc/hqc', version: '0.2.0', use: 'HQC-5', audit: 'None. First released in November 2026' },
  { name: '@noble/curves', version: '2.5.2', use: 'X25519', audit: 'Yes, most recently in August 2026, at version 2.3.0' },
  { name: '@noble/ciphers', version: '2.5.0', use: 'File encryption', audit: 'Yes, in September 2024, at version 1.0.0' },
  { name: '@noble/hashes', version: '2.5.1', use: 'Hashing and passphrases', audit: 'Yes, in January 2022, at version 1.0.0' },
]

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const nameOf = (id: AlgorithmId) => ALGORITHM_INFO.find((a) => a.id === id)!.name
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Nothing was made.')
const asBlob = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' })
const sizeText = (n: number) =>
  n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KiB` : `${(n / 1024 ** 2).toFixed(1)} MiB`

function save(name: string, bytes: Uint8Array): void {
  const url = URL.createObjectURL(asBlob(bytes))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function Fingerprint({ id }: { id: Uint8Array }) {
  return <span className="fingerprint">{hex(id).match(/.{8}/g)!.map((part, i) => <span key={i}>{part} </span>)}</span>
}

function FileField({ label, hint, accept, multiple = false, onPick }: {
  label: string; hint?: string; accept?: string; multiple?: boolean; onPick: (files: File[]) => void
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}hint`} className="note">{hint}</p>}
      <input id={id} type="file" accept={accept} multiple={multiple} aria-describedby={hint ? `${id}hint` : undefined}
        onChange={(e) => onPick([...(e.target.files ?? [])])} />
    </div>
  )
}

/** Runs one job at a time and ignores results that arrive after the page has gone. */
function useJob() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  const run = async <T,>(work: Promise<T>, done: (value: T) => void) => {
    setBusy(true)
    setProblem('')
    try {
      const value = await work
      if (alive.current) done(value)
    } catch (error) {
      if (alive.current) {
        setProblem(messageOf(error))
        report('tremor', messageOf(error), 'Refused')
      }
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  return { busy, problem, setProblem, run }
}

function MakeKeys({ made, onMade, keySaved, onKeySaved }: {
  made: MadeKeys | null; onMade: (keys: MadeKeys) => void; keySaved: boolean; onKeySaved: () => void
}) {
  const [passphrase, setPassphrase] = useState(suggestPassphrase)
  const { busy, problem, run } = useJob()
  const id = useId()
  const tag = made ? hex(made.keyId).slice(0, 8) : ''

  const submit = (e: SyntheticEvent) => {
    e.preventDefault()
    void run(runJob('make', { passphrase }), (keys) => {
      onMade(keys)
      report('calm', 'New keys made. Save both files', 'Keys made')
    })
  }

  return (
    <section aria-labelledby="keys-title">
      <h2 id="keys-title">Make your keys</h2>
      <p className="lead">You get two files. The address seals vaults and is safe to share. The key file opens them, with your passphrase.</p>
      <form className="work" onSubmit={submit}>
        <div className="field">
          <label htmlFor={id}>Passphrase for the key file</label>
          <p id={`${id}hint`} className="note">
            We picked a random one. Write it down now. If you change it, use at least {MIN_PASSPHRASE} characters; length alone does not make a phrase hard to guess.
          </p>
          <input id={id} type="text" className="text-input" value={passphrase} onChange={(e) => setPassphrase(e.target.value)}
            aria-describedby={`${id}hint`} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} disabled={busy || made !== null} />
        </div>
        <div className="controls">
          <button type="submit" className="button button-lamp" disabled={busy || made !== null}>{busy ? 'Making keys' : 'Make keys'}</button>
        </div>
      </form>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div aria-live="polite">
        {made && (
          <div className="outcome">
            <p className="outcome-title">Save both files now</p>
            <p>They exist only on this page until you do. Nobody can recover them, or the passphrase, for you.</p>
            <div className="controls">
              <button type="button" className="button button-lamp" onClick={() => { save(`bunker-${tag}.cqkey`, made.keyFile); onKeySaved() }}>Save key file</button>
              <button type="button" className="button button-outline" onClick={() => save(`bunker-${tag}.cqaddr`, made.address)}>Save address</button>
            </div>
            {keySaved && <p>Check that the key file reached your downloads. Keep it somewhere other than your vaults.</p>}
            <dl><div><dt>Fingerprint</dt><dd><Fingerprint id={made.keyId} /></dd></div></dl>
          </div>
        )}
      </div>
    </section>
  )
}

function SealFiles({ made, keySaved }: { made: MadeKeys | null; keySaved: boolean }) {
  const [picked, setPicked] = useState<{ file: File; keyId: Uint8Array } | null>(null)
  const [files, setFiles] = useState<File[]>([])
  const [vault, setVault] = useState<Uint8Array | null>(null)
  const { busy, problem, setProblem, run } = useJob()
  const keyId = picked?.keyId ?? made?.keyId
  const waitingForSave = !picked && made !== null && !keySaved

  const pickAddress = ([file]: File[]) => {
    setVault(null)
    setPicked(null)
    if (file) void run(runJob('fingerprint', { address: file }), (id) => setPicked({ file, keyId: id }))
  }
  const submit = (e: SyntheticEvent) => {
    e.preventDefault()
    const address = picked?.file ?? (made && asBlob(made.address))
    if (!address) { setProblem('Choose an address file, or make keys first.'); return }
    if (files.length === 0) { setProblem('Choose at least one file to seal.'); return }
    if (waitingForSave) { setProblem('Save your key file first. Without it, nobody can open this vault.'); return }
    setVault(null)
    void run(runJob('seal', { address, files }), (bytes) => {
      setVault(bytes)
      report('calm', `${files.length === 1 ? 'One file' : `${files.length} files`} sealed under three layers`, 'Vault sealed')
    })
  }

  return (
    <section aria-labelledby="seal-title">
      <h2 id="seal-title">Seal files</h2>
      <p className="lead">Files are encrypted here, in your browser. Nothing is uploaded, and your originals are not touched.</p>
      <form className="work" onSubmit={submit}>
        <FileField label={made ? 'Address (optional)' : 'Address'} accept=".cqaddr" onPick={pickAddress}
          hint={made ? 'Leave empty to use the keys you just made.' : 'The .cqaddr file of whoever should be able to open the vault.'} />
        <FileField label="Files to seal" multiple onPick={(f) => { setFiles(f); setVault(null) }} hint="Up to 256 MiB in total. Names are hidden too." />
        {keyId && <p>Sealing to <Fingerprint id={keyId} /><br /><span className="note">If someone sent you this address, check the fingerprint with them another way.</span></p>}
        <div className="controls"><button type="submit" className="button button-lamp" disabled={busy}>{busy ? 'Working' : 'Seal files'}</button></div>
      </form>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div aria-live="polite">
        {vault && keyId && (
          <div className="outcome">
            <p className="outcome-title">Sealed</p>
            <p>The vault is {sizeText(vault.length)}. Save it, then open it below as a test before you rely on it.</p>
            <div className="controls"><button type="button" className="button button-lamp" onClick={() => save(`vault-${hex(keyId).slice(0, 8)}.cqvault`, vault)}>Save vault</button></div>
          </div>
        )}
      </div>
    </section>
  )
}

function OpenVault() {
  const [vault, setVault] = useState<File | null>(null)
  const [keyFile, setKeyFile] = useState<File | null>(null)
  const [passphrase, setPassphrase] = useState('')
  const [visible, setVisible] = useState(false)
  const [opened, setOpened] = useState<Opened | null>(null)
  const { busy, problem, setProblem, run } = useJob()
  const id = useId()

  const submit = (e: SyntheticEvent) => {
    e.preventDefault()
    setOpened(null)
    if (!vault || !keyFile || !passphrase) { setProblem('Choose a vault and a key file, and enter the passphrase.'); return }
    void run(runJob('open', { vault, keyFile, passphrase }), (result) => {
      setOpened(result)
      report('calm', 'Vault opened. Every check passed', 'Vault opened')
    })
  }

  return (
    <section aria-labelledby="open-title">
      <h2 id="open-title">Open a vault</h2>
      <form className="work" onSubmit={submit}>
        <FileField label="Vault" accept=".cqvault" onPick={([f]) => { setVault(f ?? null); setOpened(null) }} />
        <FileField label="Key file" accept=".cqkey" onPick={([f]) => { setKeyFile(f ?? null); setOpened(null) }} />
        <div className="field">
          <label htmlFor={id}>Passphrase</label>
          <input id={id} type={visible ? 'text' : 'password'} className="text-input" value={passphrase} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            onChange={(e) => { setPassphrase(e.target.value); setOpened(null) }} />
          <label className="tick"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> Show passphrase</label>
        </div>
        <div className="controls"><button type="submit" className="button button-lamp" disabled={busy}>{busy ? 'Opening' : 'Open vault'}</button></div>
      </form>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div aria-live="polite">
        {opened && (
          <div className="outcome">
            <p className="outcome-title">Open</p>
            <p>Nothing has changed since it was sealed. That does not tell you who sealed it: anyone with the address could have. Treat unexpected files with care.</p>
            <ul className="files">
              {opened.files.map((f) => (
                <li key={f.name}>
                  <span><bdi>{f.name}</bdi> <span className="note">{sizeText(f.bytes.length)}</span></span>
                  <button type="button" className="button button-outline" aria-label={`Save ${f.name}`} onClick={() => save(f.name, f.bytes)}>Save</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {opened && vault && keyFile && <DropLayer key={hex(opened.keyId) + opened.algorithms.join()} opened={opened} vault={vault} keyFile={keyFile} passphrase={passphrase} />}
    </section>
  )
}

function DropLayer({ opened, vault, keyFile, passphrase }: { opened: Opened; vault: File; keyFile: File; passphrase: string }) {
  const [choice, setChoice] = useState<AlgorithmId | null>(null)
  const [result, setResult] = useState<{ bytes: Uint8Array; dropped: AlgorithmId } | null>(null)
  const { busy, problem, setProblem, run } = useJob()
  const name = useId()
  const left = opened.algorithms.filter((a) => a !== result?.dropped)

  const submit = (e: SyntheticEvent) => {
    e.preventDefault()
    if (!choice) { setProblem('Choose the algorithm to drop.'); return }
    setResult(null)
    void run(runJob('drop', { vault, keyFile, passphrase, algorithm: choice }), (bytes) => {
      setResult({ bytes, dropped: choice })
      report('tremor', `${nameOf(choice)} dropped. Two layers hold`, `${nameOf(choice)} dropped`)
    })
  }

  return (
    <div className="drop">
      <div className="drop-body">
        <h3 className="drop-title">Drop an algorithm</h3>
        {opened.algorithms.length < 3 ? (
          <p>This vault is down to two algorithms, which is the minimum. To go back to three, seal the files again.</p>
        ) : (
          <>
            <p>If one of the three is broken, the other two still protect this vault. Dropping it adds no secrecy. It means you no longer depend on that code.</p>
            <p className="caveat">
              <strong>Copies stolen earlier keep their old protection.</strong> This makes a new vault. It cannot change, or delete, any copy that already exists.
            </p>
            <form onSubmit={submit} className="work">
              <fieldset className="drop-choice" disabled={busy}>
                <legend>Which one?</legend>
                {opened.algorithms.map((a) => (
                  <label key={a} className="tick"><input type="radio" name={name} checked={choice === a} onChange={() => { setChoice(a); setResult(null) }} /> {nameOf(a)}</label>
                ))}
              </fieldset>
              <div className="controls"><button type="submit" className="button button-lamp" disabled={busy}>{busy ? 'Re-wrapping' : 'Drop and re-wrap'}</button></div>
            </form>
          </>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div aria-live="polite">
          {result && (
            <div className="outcome">
              <p className="outcome-title">Re-wrapped without {nameOf(result.dropped)}</p>
              <p>We opened the new vault and its contents match. Save it, then decide what to do with the old one.</p>
              <div className="controls"><button type="button" className="button button-lamp" onClick={() => save(`vault-${hex(opened.keyId).slice(0, 8)}-without-${result.dropped}.cqvault`, result.bytes)}>Save new vault</button></div>
            </div>
          )}
        </div>
      </div>
      <Strata algorithms={left} label={result ? 'The new vault' : 'This vault'} />
    </div>
  )
}

export function BunkerPage() {
  const [made, setMade] = useState<MadeKeys | null>(null)
  const [keySaved, setKeySaved] = useState(false)
  // Leaving the page ends the worker that handled the keys.
  useEffect(() => stop, [])

  return (
    <div className="page bunker">
      <header className="page-head">
        <h1>Dig in under three layers</h1>
        <p className="lead">Bunker is a file vault. One key locks your files, and three different kinds of maths bury that key. Someone who steals the vault must get through all three.</p>
        <p className="experimental"><strong>EXPERIMENTAL: not independently reviewed.</strong> Don’t use it for your only copy of anything.</p>
      </header>

      <section aria-labelledby="layers-title" className="layers">
        <Strata algorithms={ALGORITHM_INFO.map((a) => a.id)} label="A new vault" />
        <div className="prose">
          <h2 id="layers-title">What is above the key</h2>
          <p>Each algorithm produces its own secret. All three are hashed together, with everything that was exchanged, to make the key that wraps your file key. This follows a pattern NIST describes for combining algorithms. <Cites ids={['sp227']} sources={sources} /></p>
          <p>A quantum computer would threaten X25519. A breakthrough against lattices would threaten ML-KEM. HQC uses error-correcting codes. The last two rest on different problems, though they share some structure, so they are not strangers.</p>
          <p><strong>The key file is a shortcut past all of it.</strong> Someone with your vault and your key file needs only the passphrase. Keep the two apart.</p>
        </div>
      </section>

      <MakeKeys made={made} onMade={setMade} keySaved={keySaved} onKeySaved={() => setKeySaved(true)} />
      <SealFiles made={made} keySaved={keySaved} />
      <OpenVault />

      <section aria-labelledby="limits-title">
        <h2 id="limits-title">What it cannot do</h2>
        <ul className="limits">
          <li><strong>Protect a compromised computer.</strong> Malware, a hostile browser extension or a tampered copy of this page can read what you read.</li>
          <li><strong>Prove who sealed a vault.</strong> Anyone with your address can make one.</li>
          <li><strong>Spot an old version.</strong> If someone swaps in an earlier vault, it still opens.</li>
          <li><strong>Hide everything.</strong> The size, the algorithms and the fingerprint are visible to anyone who has the file.</li>
          <li><strong>Forgive.</strong> Lose the key file or the passphrase and the contents are gone.</li>
        </ul>
      </section>

      <section aria-labelledby="code-title">
        <h2 id="code-title">Whose code this is</h2>
        <p className="lead">The algorithms come from open-source libraries, never from our toy engine. The parts that join them are ours, and nobody independent has checked those.</p>
        <div className="table-scroll" role="region" aria-label="Libraries" tabIndex={0}>
          <table className="compare libraries">
            <thead><tr><th scope="col">Library</th><th scope="col">Used for</th><th scope="col">Independent audit</th></tr></thead>
            <tbody>{LIBRARIES.map((l) => <tr key={l.name}><th scope="row">{l.name} {l.version}</th><td>{l.use}</td><td>{l.audit}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="note">Audit details are as each library reports them, checked on 24 December 2026. All five had a release that month.</p>
        <div className="prose">
          <p>NIST has selected HQC but not published its standard, so the final version may differ from ours. <Cites ids={['nist', 'hqc']} sources={sources} /></p>
          <p>We would once have picked Classic McEliece, a design from the 1970s. In September 2026 Germany’s BSI advised against it for new projects, after new papers claimed much cheaper attacks. It says none is practical yet. That is why a vault should be able to change its mind. <Cites ids={['bsi']} sources={sources} /></p>
        </div>
        <h3>Sources</h3>
        <SourceList sources={sources} />
      </section>
    </div>
  )
}
