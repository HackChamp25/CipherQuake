// Written by scripts/record-toy-results.ts. Do not edit by hand.
import type { ToyResults } from './types.ts'

export const toyResults: ToyResults = [
  {
    "id": "kyberslash",
    "title": "KyberSlash",
    "description": "Round message bits with a secret-dependent division.",
    "exhibit": "kyberslash",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "tamper-check",
    "title": "The Missing Tamper Check",
    "description": "Accept every ciphertext without comparing it to the re-encryption.",
    "exhibit": "tamper-check",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "dilithium-2017",
    "title": "The Original Dilithium Bug",
    "description": "Overwrite the first mask value before using it, then use the second twice.",
    "exhibit": "dilithium-2017",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "bad-dice",
    "title": "Bad Dice",
    "description": "Read the seed once and ignore how many bytes arrived.",
    "exhibit": "bad-dice",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "dead-check",
    "title": "The Check That Never Ran",
    "description": "Double gamma1 in the verifier’s norm bound.",
    "exhibit": "dead-check",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "big-file",
    "title": "Only the First 16 Megabytes",
    "description": "Silently cut files off at the buffer limit.",
    "exhibit": "big-file",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "last-bytes",
    "title": "The Last 32 Bytes",
    "description": "Compare all but the last two numbers of the ciphertext.",
    "exhibit": "last-bytes",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "zero-lock",
    "title": "The Lock That Was Zero",
    "description": "Accept a zero from the other side of the curve exchange.",
    "exhibit": "zero-lock",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "one-character",
    "title": "One Character Too Many",
    "description": "Allow repeated hint positions in a signature.",
    "exhibit": "one-character",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "guessable-rejection",
    "title": "Guessable rejection key",
    "description": "Derive the key for bad ciphertexts from zeros instead of the secret z.",
    "exhibit": "tamper-check",
    "everyday": "survived",
    "thorough": "killed"
  },
  {
    "id": "no-abort",
    "title": "Never retry a leaky signature",
    "description": "Skip the check on low bits that makes the signer start again.",
    "exhibit": null,
    "everyday": "killed",
    "thorough": "killed"
  },
  {
    "id": "stuck-reader",
    "title": "Seed reader never advances",
    "description": "Forget to count the bytes already read, so the loop never ends.",
    "exhibit": null,
    "everyday": "timed-out",
    "thorough": "timed-out"
  },
  {
    "id": "rewritten-bound",
    "title": "Norm bound written another way",
    "description": "Replace “at least B” with “more than B minus 1”.",
    "exhibit": null,
    "everyday": "possibly-equivalent",
    "thorough": "possibly-equivalent"
  }
]
