# Security

## Report a problem

[Report it privately on GitHub](https://github.com/HackChamp25/CipherQuake/security/advisories/new). Please don't open a public issue for it. Say what you found, how to reproduce it, and which commit you used.

This is a volunteer project, so we can't promise a reply time. Only the latest version on `main` gets fixes.

## What counts

- **Bunker:** anything that breaks a promise in its [threat model](packages/bunker/THREAT_MODEL.md).
- **Shaker:** changing files outside its temporary copy, or running anything the config did not ask for.
- **The site:** script injection, or any request to another server.

## What doesn't

- **The toy engine and TOY-RSA are broken on purpose.** So are the Museum's bugs.
- Limits already listed in Bunker's threat model.

## Found a flaw in someone else's library?

If Shaker or an exhibit leads you to a possible flaw in a real library, tell that library's maintainers in private. Don't post it here.

Bunker is experimental and has not been independently reviewed. Don't use it for your only copy of anything.
