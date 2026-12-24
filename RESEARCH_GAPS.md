# Research gaps

Claims we could not verify, or chose to leave out. Checked on 24 December 2026.

- **Weak randomness in PQC key generation.** We found no confirmed incident in a shipped PQC library. Bad Dice says so and cites the nearest cases.
- **Debian advisory DSA-1571.** The Debian site served a browser check instead of the page, so we cite the CVE record. The often-quoted figure of 32,768 possible keys is left out, because we did not verify it.
- **KyberSlash severity score.** We found no official CVSS score, so the exhibit describes the demonstrated impact instead.
- **Real attacks in the wild.** We found no report of any of these bugs being exploited outside research, but we did not search exhaustively. The site makes no claim either way.
- **The original 2017 Dilithium source.** We rely on the authors' announcement and Bernstein's description. We did not download and rerun the 2017 package.
- **Who maintains libcrux.** Sources use both “Cryspen” and “CE Labs”. The exhibit only says “libcrux”.
- **The scope of libcrux's verification.** The statement that the affected code was outside the verified part comes from Symbolic Software, the reporter, which is openly critical of the project. We did not check the build files ourselves.
- **wolfSSL CVE-2026-6330.** The record lists versions 5.7.4 to 5.9.1 as affected and the vendor lists the fix in 5.9.2. We did not test either version.
- **arXiv 2611.25339.** We read the abstract, not the full paper. Read it in full before Phase 3.
- **Mosca's own paper.** ePrint refused the PDF of 2015/1075, so we read only the abstract. The Simulator cites NIST IR 8547, which states the inequality in full.
- **When Q-Day will be.** We make no claim. The visitor picks the year.
