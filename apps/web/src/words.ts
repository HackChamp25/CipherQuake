export interface Word {
  term: string
  /** Other names people search for. */
  also?: string
  meaning: string
  /** An everyday comparison. */
  like?: string
  /** A page on this site where you can see it. */
  see?: string
}

export const wordGroups: { title: string; words: Word[] }[] = [
  {
    title: 'The basics',
    words: [
      { term: 'Encryption', also: 'encrypt decrypt cipher', meaning: 'Scrambling a message so that only someone with the right key can read it. Decryption is the reverse.' },
      { term: 'Key', meaning: 'A secret number that does the locking or unlocking. The method can be public. Only the key has to stay secret.' },
      { term: 'Ciphertext', also: 'plaintext', meaning: 'The scrambled result. The readable original is called the plaintext.', see: '/simulator' },
      { term: 'Symmetric encryption', also: 'AES XChaCha20', meaning: 'The same key locks and unlocks. It is fast, so it protects the data itself.', like: 'One house key, copied for each person who lives there.' },
      { term: 'Public key and private key', also: 'asymmetric public-key cryptography', meaning: 'A matching pair. You hand out the public one freely and keep the private one to yourself.', like: 'A letterbox. Anyone can post a letter, but only you can open it.' },
      { term: 'Key exchange', also: 'Diffie-Hellman key agreement', meaning: 'A way for two people to agree on a secret while others listen.', see: '/start' },
      { term: 'Signature', also: 'digital signature', meaning: 'Proof that a message came from the holder of a private key and has not been changed. It does not hide the message.', like: 'A wax seal only one person can make.', see: '/museum/dilithium-2017' },
      { term: 'Hash', also: 'SHA-3 fingerprint', meaning: 'A short fingerprint of some data. Change one letter and the fingerprint changes completely.' },
      { term: 'Random numbers', also: 'randomness entropy seed', meaning: 'Where keys come from. If an attacker can guess them, they can guess the key.', see: '/museum/bad-dice' },
      { term: 'Capture the flag', also: 'CTF flag challenge', meaning: 'A security puzzle. Break the lock and you find a secret phrase, the flag, which proves you did it.', see: '/arena' },
      { term: 'Passphrase', also: 'password scrypt', meaning: 'Words you remember that protect a key stored in a file. A slow function called scrypt makes each guess expensive.', see: '/bunker' },
    ],
  },
  {
    title: 'The locks we use today',
    words: [
      { term: 'RSA', meaning: 'A public-key method built on multiplying two secret primes. It is safe only while nobody can work the primes back out.', see: '/epicentre' },
      { term: 'Elliptic curves', also: 'ECC X25519 P-256 ECDH', meaning: 'A newer public-key method that needs much shorter keys than RSA. X25519 is a widely used example.', see: '/simulator' },
      { term: 'TLS', also: 'HTTPS', meaning: 'The protocol behind the “https” in a web address. It agrees on a key, checks who the site is, then encrypts the connection.' },
      { term: 'Certificate', meaning: 'A signed statement that a public key belongs to a particular website.' },
    ],
  },
  {
    title: 'The quantum part',
    words: [
      { term: 'Qubit', also: 'quantum bit', meaning: 'The basic unit of a quantum computer. An ordinary bit is 0 or 1. A qubit can be in a mix of both until you read it, and then you get one or the other.', see: '/epicentre' },
      { term: 'Superposition', meaning: 'The name for that mix. It is not the same as trying every answer and picking the best one, because reading gives you a single random result.', see: '/epicentre' },
      { term: 'Quantum computer', meaning: 'A machine that computes with qubits. It is much better at a few particular problems, not faster at everything.', see: '/epicentre' },
      { term: 'Shor’s algorithm', also: 'factoring period', meaning: 'A quantum method that finds a hidden rhythm in numbers. The rhythm gives away the secrets behind RSA and elliptic curves.', like: 'Finding the length of a repeating tune by its echo.', see: '/epicentre' },
      { term: 'Grover’s algorithm', meaning: 'A quantum method that speeds up blind guessing, but far less dramatically than Shor’s. Long symmetric keys are considered a good enough answer.' },
      { term: 'Physical and logical qubits', also: 'error correction', meaning: 'Real qubits make mistakes. Many physical qubits are combined into one dependable logical qubit, which is why estimates run to thousands or millions.', see: '/epicentre' },
      { term: 'Q-Day', also: 'CRQC cryptographically relevant quantum computer', meaning: 'The day a quantum computer can break the public-key methods in use today. Nobody knows when, or if, it will come.', see: '/simulator' },
      { term: 'Harvest now, decrypt later', also: 'store now', meaning: 'Recording encrypted traffic today in the hope of unlocking it on a future machine.', like: 'Stealing a safe you cannot open yet.', see: '/simulator' },
      { term: 'Mosca’s inequality', meaning: 'A simple test. If the years your data must stay secret plus the years you need to switch are more than the years until Q-Day, some data is exposed.', see: '/simulator' },
    ],
  },
  {
    title: 'The new locks',
    words: [
      { term: 'Post-quantum cryptography', also: 'PQC quantum-safe quantum-resistant', meaning: 'Methods meant to resist quantum computers. They run on ordinary computers. Quantum cryptography is something else, and needs special hardware.' },
      { term: 'NIST', also: 'FIPS standards', meaning: 'The US standards body that ran the competition to choose the new methods. Its standards documents are called FIPS.' },
      { term: 'Lattice', also: 'learning with errors LWE', meaning: 'A regular grid of points, in hundreds of dimensions. Several new methods rely on puzzles about these grids that nobody knows how to solve quickly.', see: '/start' },
      { term: 'KEM', also: 'key encapsulation mechanism', meaning: 'A way to send someone a fresh secret key using their public key. It does the same job as a key exchange.', like: 'An open box with a snap lock. Anyone can shut it, and only the owner can open it.', see: '/museum/tamper-check' },
      { term: 'ML-KEM', also: 'Kyber FIPS 203', meaning: 'The first NIST standard for sharing keys in a post-quantum world, published in 2024. It was called Kyber before that.', see: '/museum/kyberslash' },
      { term: 'ML-DSA', also: 'Dilithium FIPS 204', meaning: 'A NIST standard for post-quantum signatures, also from 2024. It was called Dilithium before that.', see: '/museum/dilithium-2017' },
      { term: 'HQC', also: 'code-based error-correcting codes', meaning: 'A way to share keys built on error-correcting codes instead of lattices. NIST has selected it but has not published its standard yet.', see: '/bunker' },
      { term: 'Hybrid', meaning: 'Using an old method and a new one together, so an attacker has to break both.', like: 'Two locks from two different makers on one door.', see: '/museum/zero-lock' },
      { term: 'Crypto-agility', meaning: 'Being able to swap one method for another without rebuilding everything.', see: '/bunker' },
    ],
  },
  {
    title: 'How code goes wrong',
    words: [
      { term: 'Implementation bug', meaning: 'A mistake in the program, not in the maths. The method is sound, but this copy of it leaks.', see: '/museum' },
      { term: 'Side channel', meaning: 'A leak through how a program behaves, such as its timing or power use, and not through its answers.', like: 'Guessing a card from how long someone hesitates.', see: '/museum/kyberslash' },
      { term: 'Constant time', meaning: 'Code written so that secret values do not change how long it takes. It closes the timing side channel.', see: '/museum/kyberslash' },
      { term: 'Tampered ciphertext', also: 'chosen ciphertext Fujisaki-Okamoto', meaning: 'A scrambled message an attacker has altered on purpose, to learn something from how the receiver reacts.', see: '/museum/tamper-check' },
      { term: 'Truncation', meaning: 'Cutting data off at a limit. It is dangerous when it happens without an error, because everyone believes all of it was handled.', see: '/museum/big-file' },
      { term: 'Signature malleability', also: 'malleable SUF-CMA canonical encoding', meaning: 'When one valid signature can be rewritten into another that is also valid for the same message. The message stays protected, but the signature no longer works as a unique ID.', like: 'Tickets “17” and “017” for the same coat.', see: '/museum/one-character' },
      { term: 'Regression', meaning: 'Something that used to work and was broken by a later change.', see: '/museum/one-character' },
      { term: 'CVE', also: 'vulnerability', meaning: 'A public ID for a known security flaw, so everyone can be sure they mean the same one.', see: '/museum' },
      { term: 'Responsible disclosure', meaning: 'Telling the maintainers about a flaw in private and giving them time to fix it before going public.' },
    ],
  },
  {
    title: 'Checking the work',
    words: [
      { term: 'Known-answer test', also: 'KAT test vector', meaning: 'Running code on official inputs and comparing with the official outputs. Useful, but it only covers those inputs.' },
      { term: 'Mutation testing', also: 'mutant', meaning: 'Planting a bug on purpose to see whether the tests notice.', like: 'Testing a smoke alarm with real smoke.', see: '/shaker' },
      { term: 'Killed and survived', meaning: 'A planted bug is killed when a test fails because of it. If every test still passes, it survived, and you have found a blind spot.', see: '/shaker' },
      { term: 'Threat model', meaning: 'A plain list of what a system protects, from whom, and what it does not protect.', see: '/bunker' },
      { term: 'Audit', meaning: 'An independent expert review. Bunker has not had one.', see: '/bunker' },
      { term: 'Toy parameters', meaning: 'Numbers made tiny on purpose, so attacks finish in seconds. They are for learning and protect nothing.' },
    ],
  },
]
