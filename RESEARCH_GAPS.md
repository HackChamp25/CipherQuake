# Research gaps

Claims we could not verify, or chose to leave out. Checked on 24 to 26 December 2026.

- **Weak randomness in PQC key generation.** We found no confirmed incident in a shipped PQC library. Bad Dice says so and cites the nearest cases.
- **Debian advisory DSA-1571.** The Debian site served a browser check instead of the page, so we cite the CVE record. The often-quoted figure of 32,768 possible keys is left out, because we did not verify it.
- **KyberSlash severity score.** We found no official CVSS score, so the exhibit describes the demonstrated impact instead.
- **Real attacks in the wild.** We found no report of any of these bugs being exploited outside research, but we did not search exhaustively. The site makes no claim either way.
- **The original 2017 Dilithium source.** We rely on the authors' announcement and Bernstein's description. We did not download and rerun the 2017 package.
- **Who maintains libcrux.** Sources use both “Cryspen” and “CE Labs”. The exhibit only says “libcrux”.
- **The scope of libcrux's verification.** The statement that the affected code was outside the verified part comes from Symbolic Software, the reporter, which is openly critical of the project. We did not check the build files ourselves.
- **wolfSSL CVE-2026-6330.** The record lists versions 5.7.4 to 5.9.1 as affected and the vendor lists the fix in 5.9.2. We did not test either version.
- **Mosca's own paper.** ePrint refused the PDF of 2015/1075, so we read only the abstract. The Simulator cites NIST IR 8547, which states the inequality in full.
- **When Q-Day will be.** We make no claim. The visitor picks the year.
- **Crucible's test list.** We read the announcement and the harness in @noble/post-quantum, not Crucible's source. We have not run it.
- **History of mutation testing.** The Shaker page calls it an old idea and gives no date or inventor.
- **How cheap the new McEliece attacks are.** We rely on BSI's summary. The papers disagree and most are not peer-reviewed, so the site gives no cost figures.
- **Library audits.** We rely on each library's README, plus the scope section of Cure53's 2022 hashing report. We did not read the other reports, and did not confirm the 2026 curves audit with Trail of Bits.
- **When the HQC standard will appear.** NIST says work is under way. We give no date.
- **Other HQC packages.** Several exist on npm. We did not evaluate them.
- **Qubit estimates.** We checked each figure against the paper's abstract, not its full argument. Several are preprints. The list is a selection.
- **The largest quantum computer today.** Trackers disagree, and count different things. The Epicentre shows two published experiments instead of naming a record holder.
- **Cloudflare's 73%.** Taken from its 2026 Year in Review post. We did not check the underlying data. It covers human HTTPS connections to Cloudflare only.
- **Safari itself.** We test WebKit, the engine behind it, not Safari on a Mac or iPhone. Moving between controls with Tab is tested in Chromium and Firefox only.
- **The four newest exhibits.** We read the advisories, CVE records and fixing commits. We did not run the affected versions or the published proofs of concept.
- **The wolfSSL attack's figures.** The 98% success rate and the roughly 350 messages come from the CVE record. We did not reproduce them. One secondary source gives a score of 7.5, and we use the 8.3 from the CVE record.
- **Which ml-dsa versions had the repeated-hint bug.** The CVE record says 0.0.4 up to 0.1.0-rc.4. The advisory text names 0.1.0-rc.2 and commits since February 2025. We use the CVE range.
- **Papers behind the Arena.** For Prange, Nguyen and Regev, and Arora and Ge we checked the bibliographic records and search summaries, not the full papers. Other challenges describe general methods and name no source.
- **Who found the Russh bug.** The records we read name nobody, so the exhibit does not either.
