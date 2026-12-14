# Sundai Hack 154 · AI, Security & Privacy

[Explore the eleven ideas](https://wilsonwu-ai.github.io/sundai-hack-154/) · [Open the original Over18 Proof](https://wilsonwu-ai.github.io/sundai-hack-154/over18.html) · [Open Case Count Proof](https://wilsonwu-ai.github.io/sundai-hack-154/caselog/) · [Event board](https://sundai.club/events/boston/ai-security-privacy-hack-154?tab=ideas)

Pick an idea to see an animated diagram and a plain-language explanation. **STAR overview** walks through the problem, goal, approach and observed result. **Try demo** runs the experiment. **Build notes** describes the assumptions and limits. You can bookmark any view, pause the graphics or move between ideas with the arrow buttons.

The original project code and all eleven prototypes are available under the [MIT License](LICENSE). See [License](#license) for the separate Over18 Proof and Case Count Proof distributions and third-party notices.

## The collection in STAR format

| Stage | What happened |
| --- | --- |
| **Situation** | Eleven ideas at the Boston hack asked how to spot unexpected behaviour, protect personal details or check a claim. |
| **Task** | Give someone new to the subject a way to try each idea and see what the result means. |
| **Action** | Built a browser experiment for every pitch, with fictional examples, animated diagrams and a separate explanation of each experiment’s limits. |
| **Result** | Visitors can change one input at a time and see what changes. An altered log fails verification, a private handoff stops at the gate and a signed age answer fails if it is flipped. |

The names credit the people who proposed the ideas. The implementations, illustrations and test results here are independent teaching prototypes. Some titles have been shortened for the index. Each link below opens a working example.

| Experiment | Idea by | What to try |
| --- | --- | --- |
| [BlueSecret](https://wilsonwu-ai.github.io/sundai-hack-154/#bluesecret/try) | Nash Gadre | Compare two synthetic Bluetooth activity logs. |
| [SQLite Ledger](https://wilsonwu-ai.github.io/sundai-hack-154/#sqlite-ledger/try) | Thomas Barrasso | Edit a row or truncate a chain. Also try the [native extension](prototypes/sqlite/). |
| [ToneCom](https://wilsonwu-ai.github.io/sundai-hack-154/#tonecom/try) | Nash Gadre | Compare fictional audio levels and move the peak threshold. |
| [Private Forms](https://wilsonwu-ai.github.io/sundai-hack-154/#private-forms/try) | Gabriel Montague | Select one encrypted field or present an ambiguous label. |
| [3D Network Inspector](https://wilsonwu-ai.github.io/sundai-hack-154/#network/try) | Hunter Harris | Rotate a sample network and follow a third-party data route. |
| [Family Anonymizer](https://wilsonwu-ai.github.io/sundai-hack-154/#anonymizer/try) | Nilli Martinez | Mask names and common contact patterns locally. Check what the filter missed. |
| [ADS-B Route Check](https://wilsonwu-ai.github.io/sundai-hack-154/#ads-b/try) | Christian Clay | Compare simulated aircraft reports with a route line. |
| [OpenSSL in Rust](https://wilsonwu-ai.github.io/sundai-hack-154/#rust/try) | Gabriel Montague | Compare [Rust SHA-256](prototypes/rust/) with Web Crypto and inspect two solver proofs. |
| [QuantaVeil](https://wilsonwu-ai.github.io/sundai-hack-154/#quantaveil/try) | Tejas Vishe | Change a signed age answer and check a hash-based signature. |
| [Encrypted Keywords](https://wilsonwu-ai.github.io/sundai-hack-154/#keywords/try) | Ted Schwartz | Search four encrypted dictionary words and return one bit. |
| [BabelGuard](https://wilsonwu-ai.github.io/sundai-hack-154/#babelguard/try) | Eduardo Baena | Check a proposed handoff against two explicit permissions. |

## What runs locally

- **Signals, routes and networks** use synthetic data. The two signal exhibits teach defensive review. Neither accesses hardware or sends a signal. The spatial inspector is a browser projection of a 3D graph. The flight example measures geometry only.
- **Encrypted examples** run the client, evaluator and key holder in a disposable worker on the same device. [Microsoft SEAL](https://github.com/microsoft/SEAL) via [node-seal](https://github.com/s0l0ist/node-seal) computes over BFV ciphertexts. The form experiment uses a label rule in place of a trained browser agent. The keyword calculation runs on four encrypted one-hot rows, computing `1 − ∏(1 − bit)` and masking all but the requested slot. These examples illustrate the roles. They provide no isolation from the person running the browser.
- **QuantaVeil** uses [SLH-DSA-SHA2-128f](https://csrc.nist.gov/pubs/fips/205/final) from [noble-post-quantum](https://github.com/paulmillr/noble-post-quantum). A sample issuer learns the example age and signs a predicate. A signature alone does not supply zero knowledge. The independent Over18 project below demonstrates a different proof system. Neither implements a complete post-quantum zero-knowledge identity service.
- **Privacy tools** use literal names, patterns and fixed permission lists. Keep examples fictional. The page makes no model calls or uploads. Results reset when you leave the idea.

The editable illustrations are in [art.svg](docs/lab/art.svg), with the animation and data-driven diagrams in [scene.js](docs/lab/scene.js) and [style.css](docs/lab/style.css). The STAR copy and credits live in [ideas.js](docs/lab/ideas.js). The static files include local font and library licenses under [vendor](docs/lab/vendor/).

## Run and verify the explorer

Use Node 20.19+ and Python 3. GitHub Pages serves the checked-in `docs/` directory directly from `main`.

```sh
npm ci --ignore-scripts
npm run serve
# In another terminal, with Chrome installed
npm run test:browser
npm test
```

The browser checks cover 320, 390, 820, 1024 and 1366 CSS pixels, plus desktop and phone interactions, motion preferences and the original proof and replay flow. To check a deployment, run `npm run test:browser -- https://wilsonwu-ai.github.io/sundai-hack-154/`. The Node suite has twelve explorer tests alongside the eighteen Over18 Proof tests, thirty-four [Case Count Proof](#case-count-proof) tests and four tests for its stamped-log page, [What the old hospital keeps](docs/caselog/ledger.html).

To refresh the pinned font and crypto bundles, run `npm run build:lab`. The WebAssembly hash is built separately using the [Rust instructions](prototypes/rust/). Run `npm run manifest` after any change in `docs/`.

## Ideas from other Hack 154 teams

Other teams built their own projects at the same hack. We read their repositories and took three ideas. Each one is the idea only, no code copied: the code and words here are ours.

| Idea we used | Where it is here | From | Licence of that project |
| --- | --- | --- | --- |
| A log where each entry's stamp depends on the one before, with the latest stamp kept outside: a full rewrite is caught only by that outside copy | [What the old hospital keeps](https://wilsonwu-ai.github.io/sundai-hack-154/caselog/ledger.html) ([source](docs/caselog/ledger.html)) | [SQLite Ledger](https://github.com/LastByteLLC/sqlite-ledger) ([demo](https://lastbytellc.github.io/sqlite-ledger/)) | Apache-2.0. Idea only, no code copied. |
| Requests that expire: each challenge is refused after 10 minutes | Over18 Proof and Case Count Proof ([`docs/js/challenge.js`](docs/js/challenge.js)) | [Sealed Message](https://github.com/tedschw/sealed-message) | GPL-3.0. Idea only, no code copied. |
| Record the hash of the circuit source | The hash tables in [Build and test Case Count Proof](#build-and-test-case-count-proof) and [Check it yourself](#check-it-yourself) | [Sealed Message](https://github.com/tedschw/sealed-message) | GPL-3.0. Idea only, no code copied. |

### Built at Hack 154

Seven of the eleven ideas in the explorer were also built for real by a team at the hack. Each idea's build notes link to that project.

| Idea in the explorer | Built at Hack 154 | What it does |
| --- | --- | --- |
| BlueSecret, ToneCom | [MalCom](https://github.com/allnash/MalCom) | Shares data covertly over existing Bluetooth and sound channels |
| SQLite Ledger | [SQLite Ledger](https://github.com/LastByteLLC/sqlite-ledger) ([demo](https://lastbytellc.github.io/sqlite-ledger/)) | A SQLite extension that can rewind changes, check integrity and catch tampering, with inclusion and consistency proofs |
| 3D Network Inspector | [Vision Pro Quantum Lab](https://github.com/hunterh37/NullSpace) | Network traffic, code weaknesses and post-quantum lattices in 3D on Vision Pro, with a 15-step course |
| OpenSSL in Rust | [verissl](https://github.com/big-help-ai/verissl) | Rust crypto building blocks proven correct in Lean 4 (posted on Sundai by a Hack 154 participant; not on the event's Projects tab) |
| Encrypted Keywords | [Sealed Message](https://github.com/tedschw/sealed-message) | Checks encrypted messages for banned keywords with zero-knowledge proofs |
| BabelGuard | [BabelGuard](https://github.com/ebaenamar/covert-channel-auditor) | Detects and stops covert communication between AI agents |

Other projects at the hack:

- [Agent Black Box](https://github.com/aldiyar3151-gif/agent-black-box) ([demo](https://aldiyar3151-gif.github.io/agent-black-box/))
- [Safe Agent](https://github.com/wanggiya/safeAgent)
- [DreamData](https://github.com/albus-xiao-03/dreamdata)
- [Glass Street](https://github.com/vyahhi/glass-street)
- [On-chain Mercor](https://compete.godiverge.com/)

---

# Case Count Proof

A new hospital can check a surgeon's case numbers for itself, signed by the hospitals where the cases happened, and never receives a patient record.

*I want to be able to* prove my case numbers to a new hospital *without having to trust* my inbox, a spreadsheet or the new hospital *with* my patients' records.

[Open Case Count Proof](https://wilsonwu-ai.github.io/sundai-hack-154/caselog/)

Built at Sundai Hack 154 from an idea by Dr. Souheil Adra, a practicing surgeon. It reuses Over18 Proof's circuit parts (EdDSA signatures over Poseidon hashes) with a sum and a threshold in place of a date check.

> **Demo, not production.** The hospital keys are public on purpose, and the hospitals, the surgeon and every count are made up. Read [What Case Count Proof does not do](#what-case-count-proof-does-not-do) before you rely on any of this.

## Situation

Medicare's hospital rules say medical staff are selected on "individual character, competence, training, experience, and judgment" ([42 CFR 482.12(a)(6)](https://www.ecfr.gov/current/title-42/section-482.12)), and case volume is one way to show experience. One health system's surgery privileges form asks for "at least 50 general surgical procedures during the past 24 months" ([form](https://www.healthpartners.com/content/dam/brand-identity/pdfs/care/surgery-delineation-of-privileges.pdf)).

Dr. Souheil Adra, the practicing surgeon who brought this idea to the hack, described how that proof travels today. The old hospital exports a PDF or spreadsheet of the surgeon's cases, it arrives by regular email, and the surgeon is told to delete the rows with patient data before passing it on. There is no standard format, and the new hospital cannot check that the file is real.

Deleting names is not enough. HIPAA's de-identification rule lists "All elements of dates (except year) for dates directly related to an individual" among the identifiers to remove ([45 CFR 164.514(b)(2)(i)(C)](https://www.ecfr.gov/current/title-45/section-164.514)), and a case log is a list of surgery dates.

**How the proof travels today.** Five steps, and in every source we found, no signature a computer can check:

![Flowchart of five steps. 1: The new hospital asks for a number, for example at least 50 cases in 24 months. 2: The old hospital pulls the cases, as a count or a list of cases with dates, with no standard format. 3: The file travels by ordinary email, to the surgeon or straight to the new hospital; for locum work, a staffing agency collects it. 4: Patient details are removed by hand, and the file does not show what was taken out or changed. 5: The new hospital cannot check it: we found no signature a computer can verify, and checking it would mean going back to the old hospital.](docs/caselog/img/flow-today.png)

**The same request with Case Count Proof.** One signature where the cases happened, checked by a computer:

![Flowchart of four steps. 1: Each past hospital signs its monthly counts once, counts only, with no names and no dates of single operations. 2: The signed counts stay with the surgeon, on the surgeon's own phone or laptop. 3: One button answers the request, for example at least 50 in the last 24 months. 4: The new hospital checks it in milliseconds. It learns yes, and which hospitals signed; one proof never shows a patient, a case date or the exact count.](docs/caselog/img/flow-proof.png)

**What the paperwork says.**

![Bullet point on a hospital web page: Direct email from the practitioner authorizing release of case logs to the practitioner or to a specific healthcare entity.](docs/caselog/img/umass-email-release.png)
![Bullet point on the same page: A listing of the name of the procedure performed and the number of times the procedure has been performed for the requested time period.](docs/caselog/img/umass-count-listing.png)

**One email from the surgeon releases the log.** What comes back is a count for each procedure, in that hospital's own format. Screenshot, cropped: [UMass Memorial Health, case log requests](https://www.ummhealth.org/physicians/medical-group-home/physicians/medical-staff-services-overview/provider-verification-portals/case-logactivity-profile-requests-0), 13 December 2026.

![Checklist item on a staffing agency web page: Case Logs / Procedure Logs* for the previous 2 years (*All Protected Health Information Removed).](docs/caselog/img/barton-case-logs.png)

**Removing patient data is an instruction, not a system.** A locum staffing agency asks for two years of case logs with all patient information removed. Screenshot, cropped: [Barton Associates, credentialing for locum tenens providers](https://www.bartonassociates.com/credentialing-for-locum-tenens-providers/), 13 December 2026.

- **The number decides.** A federal guidebook example describes a hospital that grants cardiac privileges only to doctors who did "50 cardiac procedures in the previous year". [NPDB Guidebook](https://www.npdb.hrsa.gov/guidebook/EClinicalPrivilegesQA7.jsp)
- **There is no standard log.** The American College of Surgeons retired its Surgeon Specific Registry, which held surgeons' own case logs, in 2026. For future case logging, it says "the ACS does not endorse any case log system". [ACS](https://cqi.facs.org/documents/SSR/SSR_Retirement_FAQ.pdf)
- **Where hospitals do sign case lists, they sign paper.** For board certification, orthopaedic surgeons take a printed case list to each hospital's Medical Records Director to verify and sign. Plastic surgeons send their board a printed case list with a notarized affidavit from each hospital's medical records office. [ABOS](https://www.abos.org/certification/part-ii/case-lists/case-list-instructions/) · [ABPS](https://www.abplasticsurgery.org/media/26439/2026-27-BOI-FINAL-7-1-26.pdf)
- **Email is a common place for health data to leak.** In breaches affecting 500 or more people reported to HHS from September 2009 to December 2023, email was where the data sat in 22%, second only to network servers. [HHS Office for Civil Rights](https://ncvhs.hhs.gov/wp-content/uploads/2024/04/S-Presentation-NCVHS-FC-Day-2-OCR-Noonan.pdf)
- **Even dates count as identifiers.** HIPAA's de-identification rule lists "All elements of dates (except year) for dates directly related to an individual". [45 CFR 164.514(b)(2)(i)(C)](https://www.ecfr.gov/current/title-45/section-164.514)
- **It is slow.** In surveys the AMA reported on, most respondents said physician credentialing and privileging "typically takes from three to four months". [AMA](https://ama-assn.org/medical-residents/transition-resident-attending/what-might-delay-start-your-first-physician-job)

## Task

Let the new hospital check one fact, "at least N cases of this procedure in these months", signed where the cases happened. No patient name, record number or surgery date leaves the old hospital, and only that one fact leaves the surgeon's phone.

## Action

1. **Once, at each past hospital:** the hospital signs the surgeon's monthly case counts for each procedure, 24 months per record (EdDSA over a Poseidon hash). Patient names, record numbers and dates of surgery never go into the record.
2. **Each request:** the new hospital picks the procedure, the months it counts and the number it needs, and sends its own name and a fresh one-time number. The request expires 10 minutes after it is made (an idea from [Sealed Message](#ideas-from-other-hack-154-teams)).
3. **On the surgeon's phone:** a Groth16 zero-knowledge proof shows that the signed counts inside those months add up to at least that number, across up to two hospitals, each hospital counted once.
4. **The new hospital** checks the proof against its own request and the hospital keys it trusts. It accepts or rejects, and learns which hospitals signed.

| The new hospital receives | The new hospital never receives |
|---|---|
| The proof, about 720 bytes | Patient names or record numbers |
| Which hospitals signed (their public keys) | Dates of surgery, or which months had cases |
| The procedure, months and number it asked for | The exact count |
| A hash of its own name, and its one-time number | How many cases came from each hospital |

## Result

The demo has one made-up surgeon who moved hospitals in July 2025, and three made-up requests:

| Request | Cases in the window | Outcome |
|---|---|---|
| General surgery privileges: at least 60 laparoscopic gallbladder removals, Dec 2024 to Nov 2026 | 20 at the first hospital and 50 at the second | Accepted. Neither hospital alone reaches 60, so the proof needs both records. |
| A staffing agency: at least 15 laparoscopic appendix removals, Dec 2025 to Nov 2026 | 0 at the first hospital and 20 at the second | Accepted, with or without the first hospital's record |
| Hernia privileges: at least 40 inguinal hernia repairs, Dec 2024 to Nov 2026 | 9 and 21, so 30 | No proof can be made. The phone sends nothing. |

- **Circuit:** 27,735 constraints, 11 public and 56 private inputs. It fits the same public powers-of-tau file as Over18 Proof (2^15).
- **Speed:** about 2.8 s to make a proof in Chrome on an Apple M4 Max, measured with real clicks and run single-threaded as the page runs it. Checking a proof took 9 ms once the verification key was loaded, and 42 to 104 ms for a first check, which also loads it. The 13.5 MB proving key and 5.1 MB circuit file download once.
- **Cheating attempts that fail, each tested against the real circuit and proving key** (either no proof can be made, or the proof is rejected): using one hospital's record twice, editing one month's count, using another surgeon's record, using another procedure's record, replaying a proof with a different one-time number, claiming a higher number than the proof was made for, and naming a hospital the requester does not trust. In the browser, sending a proof again and showing it to another hospital are both rejected, and so is a proof that answers a request more than 10 minutes old.

## What Case Count Proof does not do

- **The hospital keys are public on purpose,** so anyone can sign a record for any count. That is the biggest gap between this demo and a real credential.
- **A signature is not an audit.** The proof shows that a hospital signed these counts, not that the counts are right. A log nobody can quietly edit, with its latest stamp kept outside the hospital, shows the counts were not changed afterwards: try [What the old hospital keeps](https://wilsonwu-ai.github.io/sundai-hack-154/caselog/ledger.html) ([source](docs/caselog/ledger.html)), an idea from [SQLite Ledger](https://github.com/LastByteLLC/sqlite-ledger).
- **The old hospital has to be willing to sign.** It does the work and the new hospital gets the benefit.
- **One record per hospital, surgeon and procedure.** The circuit counts each hospital once, and a proof combines at most two hospitals and 24 months from each.
- **Asking again and again can narrow down the count.** A real wallet should limit how often it answers.
- **The new hospital learns which hospitals signed.** It needs that to trust the proof.
- **Case numbers screen a surgeon; they do not prove skill.** The new hospital still reviews and observes new surgeons.
- **The same proof-system limits as Over18 Proof apply:** see [The BN254 warning](#the-bn254-warning) and [Two proof systems](#two-proof-systems). The Groth16 key here was made by one person, who could in principle forge proofs.
- **Not legal advice.** Whether a given case log is covered by HIPAA is a question for counsel.

## Will hospitals sign?

The cryptography is the easy part; adoption is the open question. Hospital records offices already sign case lists, on paper, for the surgical boards: orthopaedic surgeons take a printed case list to each hospital's Medical Records Director to verify and sign ([ABOS](https://www.abos.org/certification/part-ii/case-lists/case-list-instructions/)), and plastic surgeons send a printed case list with a notarized affidavit from each hospital's medical records office ([ABPS](https://www.abplasticsurgery.org/media/26439/2026-27-BOI-FINAL-7-1-26.pdf)). Case Count Proof asks for the same attestation in a form a computer can check. The American College of Surgeons' Surgeon Specific Registry, which held surgeons' own case logs, was set to go "fully offline on June 26, 2026", and for future case logging "the ACS does not endorse any case log system" ([ACS](https://cqi.facs.org/documents/SSR/SSR_Retirement_FAQ.pdf)). Health records that an app can verify have been offered at scale before. On November 17, 2021, Epic announced its "COVID vaccine passport tool now available to around 70 million patients", which can "display a QR code that businesses and event organizers can scan with the SMART Health Card Verifier app" ([Epic](https://www.epic.com/epic/post/epic-covid-vaccine-passport-tool-now-available-to-around-70-million-patients)). A likely first user is the locum staffing industry, which moves physicians between hospitals all year: CHG's 2024 report says about "52,000 physicians work temporary locum tenens assignments" in the U.S. each year ([report](https://www.chghealthcare.com/images/locums-report/pdf/2024-state-of-locums-report.pdf)).

## Build and test Case Count Proof

```sh
# circom 2.2.3 as in "Build it yourself" below; point CIRCOM at it if it is not on PATH
CIRCOM=/path/to/circom npm run build:caselog   # compile, check the ptau hash, Groth16 setup with one contribution
npm run issue:caselog                          # sign the made-up records with the public demo keys
npm test                                       # every suite, with real proofs
npm run serve                                  # then open http://127.0.0.1:8154/caselog/
```

`build:caselog` refuses to replace an existing key; pass `-- --replace` to make a new one. Its hash will change, because each setup has a fresh random contribution.

| File | Bytes | SHA-256 |
|---|---|---|
| `docs/caselog/zk/caselog.wasm` | 5,108,979 | `3e56e86c31cae7d14417f9b15c185ca08c7375721d13b68e19f1b9b1bb52321e` |
| `docs/caselog/zk/caselog_groth16.zkey` | 13,451,123 | `0714aa2bc6f7a8a9e539a65f41beb741a908240ef70e7e92b7c4c0adfbdfc6f2` |
| `docs/caselog/zk/verification_key_groth16.json` | 4,758 | `c6c942bdba3577d639c86da9210c0ca6f957dcaabcd14e832b0073f4ee170473` |
| `circuits/caselog.circom` (the circuit source) | 9,201 | `968dae242110699aa86cd86264c6d1f14ad4d3cc1f0b5055198644b79567a96e` |

Recording the circuit source's hash is an idea from [Sealed Message](#ideas-from-other-hack-154-teams). A source hash alone does not prove the proving key was made from that source: rebuild the circuit and run `snarkjs zkey verify` to check that.

Files: [`circuits/caselog.circom`](circuits/caselog.circom), [`scripts/build-caselog.sh`](scripts/build-caselog.sh), [`scripts/issue-caselog.mjs`](scripts/issue-caselog.mjs), [`docs/caselog/`](docs/caselog/) and [`test/caselog.test.mjs`](test/caselog.test.mjs).

---

# Over18 Proof

Prove you are old enough without showing a website your birthdate, your ID or your face. The website picks the age (21 for a bar, 18 for a game store) and learns one fact: yes or no.

*I want to be able to* prove I am old enough *without having to trust* the website *with* my birthdate. (The fill-in sentence is from the Hack 154 kickoff talk.)

[Launch Over18 Proof](https://wilsonwu-ai.github.io/sundai-hack-154/over18.html)

Built at [Sundai Hack 154: AI, Security and Privacy](https://www.sundai.club/events/boston/ai-security-privacy-hack-154) (MIT, 2026-12-13). Built solo so far; anyone is welcome to join. Open an issue or a pull request. Also from this hack: [Hidden Prompt Finder](https://wilsonwu-ai.github.io/sundai-hack-154-prompt-finder/), which shows what an AI agent would read on a page that you cannot see.

> **Demo, not production.** The issuer key is public on purpose, so anyone can make a credential for any birthdate. Read [Limits](#limits) before you rely on any of this.

## Why

More websites now ask for a face scan or an ID upload to check age, and those uploads leak.

- Age checks and ID uploads were the second-largest security topic on Hacker News in our research pull: 20,084 points over 40 stories. The most-argued one was [Discord's face scan or ID rule](https://news.ycombinator.com/item?id=46945663), with 2,046 points and 2,041 comments.
- A VPN vendor's report, [summarised by Security Affairs](https://securityaffairs.com/197855/reports/88-id-verification-breaches-show-the-cost-of-collecting-identity-data.html), counts 88 ID-verification breaches since 2011. In 41 of them, ID scans or selfies leaked.

A website that sells to adults needs one fact: is this person old enough (18, or 21 for a bar)? This demo shows a check that sends that one fact and nothing else.

## How it works

1. **Once:** an issuer (in real life a DMV or a bank) signs your birthdate. Your phone keeps the signed credential. In the demo, "Demo DMV" has already signed four made-up people.
2. **Each visit:** the website sends a challenge: its own name, a one-time number, and a cutoff date: today minus the age it asks for (21 for the bar, 18 for the game store).
3. **On your phone:** a zero-knowledge proof shows that the issuer signed a birthdate on or before the cutoff, for this website and this one-time number. The birthdate and the signature never leave the phone.
4. **The website** checks the proof against its own challenge and the issuer key it trusts. It learns yes or no.

| The website receives | The website never receives |
|---|---|
| The proof: about 720 bytes of numbers (Groth16) | Your birthdate |
| The issuer's public key | Your name, photo or ID number |
| The cutoff date it asked for | The issuer's signature over your birthdate |
| A hash of its own name | Anything in the proof that could tie this visit to your other visits |
| The one-time number it sent | |

The page shows the raw proof, so anyone can see exactly what was sent.

## What the demo lets you try

- **Pick the website.** bar-tab.example asks for 21 or older; games.example asks for 18 or older. The same credential works for both, and each proof answers only its own website's rule.
- **Alex** (born 1998) proves 21+ to the bar and 18+ to the game store.
- **Sam** turns 18 on 2026-12-13, the day of the hack. The game store says yes; for the bar, no proof is possible.
- **Jordan** turns 18 one day later, so no proof is possible yet for either website.
- **Riley** is 14. No proof is possible, and nothing is sent.
- **Replay a proof** on the other website, or send it to the same website twice. Both are rejected, and the page says why.

## Threat model

Written with the questions from the Hack 154 kickoff talk: who is in the system, whom do you have to trust, and what still holds when something goes wrong.

**System model.** Three parties. The issuer signs a birthdate once. Your browser (the wallet) keeps the credential and makes proofs. The website sends a challenge and checks the proof. There is no line from the website to the issuer: the website never contacts it, so the issuer never learns where a credential is used.

**Whom you have to trust**

| Part | Trusted with | If it fails |
|---|---|---|
| The issuer | your birthdate, and its own signing key | it can sign false birthdates; it still cannot see where you use them |
| BN254 and the proof system | the website's yes | proofs can be forged (see [The BN254 warning](#the-bn254-warning)) |
| The Groth16 setup (one person) | the website's yes | that person could forge proofs; PLONK has no setup secret |
| This page's code | everything on your device | check it against `docs/manifest.json` (see [Check it yourself](#check-it-yourself)) |
| The website | nothing about you | it learns yes or no, for its own rule |

**Goals.** Keep the birthdate confidential. Keep the yes honest: no proof without a real credential that meets the rule. Keep visits unlinkable: two websites comparing records cannot tell from the proofs whether the same person visited both, because every proof is made fresh. (Tracking by IP address or cookies is a separate problem.)

**When something goes wrong**

| Even if | This still holds | This breaks |
|---|---|---|
| The website's records leak, years later | Your birthdate stays private: a Groth16 proof carries no information about it, even for an attacker with unlimited computing power | Nothing new |
| BN254 is broken | Your birthdate stays private, for the same reason | Someone could forge a proof without a credential, so a website could be fooled into a yes |
| The issuer is hacked | Where you used your credential stays private: no website contacts the issuer | The attacker can sign false birthdates until websites switch to a new key |
| Someone copies your proof | It is useless to them: one website, one one-time number | Nothing |

## The BN254 warning

On December 6, 2026, the Ethereum Foundation [wrote](https://blog.ethereum.org/2026/12/06/bn254-security-warning) that BN254 "should now be treated as insecure, including against classical, non-quantum attackers." It was on the Hack 154 kickoff slides.

Both proof systems in this demo (Groth16 and PLONK, through circom and snarkjs) run on BN254, and the EdDSA signature and Poseidon hash from circomlib are built for its number field.

- **What a break would mean here:** someone could make a valid-looking proof without any credential, so a website could be fooled into a yes.
- **What it would not mean:** a Groth16 proof (the default) carries no information about the birthdate, so stored proofs stay private.
- **The way out:** move to a stronger curve such as BLS12-381. circom can compile for it (`--prime bls12381`) and snarkjs can prove on it, but the signature and hash parts used here would need versions built for that curve's field, which changes the credential format. That is more than a hack day allows safely, so this demo stays on BN254 and says so.

## Security design

### The circuit (`circuits/over18.circom`)

One small circuit holds every rule. It uses audited [circomlib](https://github.com/iden3/circomlib) parts only.

- **Signature:** an EdDSA check over a Poseidon hash of `(credential type, birthdate)`. The credential type ("over18-v1") stops a signature made for some other purpose from being reused here.
- **Date rule:** `birthdate <= cutoff` with `LessEqThan(32)`. Both dates first pass a 32-bit range check (`Num2Bits(32)`). Without it, a huge number could wrap around the field and pass the comparison; there is a test for exactly that.
- **Binding:** the website's name (hashed) and the one-time number are public inputs, so a proof made for one website and one visit fails anywhere else.
- **Size:** 8,708 constraints (7,721 non-linear, 987 linear); 5 public inputs and 4 private ones.
- **Static analysis:** [circomspect](https://github.com/trailofbits/circomspect) 0.9.0 by Trail of Bits reports 4 findings. All 4 are on two lines that square the website and one-time number so the compiler keeps them in a constraint, which is intended. None are on the range checks, the comparison or the signature.

### The website check

- The website builds the public values it expects from **its own** challenge and **its own** list of trusted issuers, then verifies the proof against those. It never trusts values the phone sends; it reads them only to explain a rejection in plain words.
- Each one-time number works once. After a successful check the website marks it spent and makes a new one.
- Each challenge also expires 10 minutes after it is made (`CHALLENGE_LIFETIME_MS` in [`docs/js/challenge.js`](docs/js/challenge.js), shared with Case Count Proof). An answer to an older challenge is refused with a plain reason, and the website makes a fresh challenge. A challenge saved in the tab that is older than that, or has no time on it, is replaced when the page loads. The page shows when the current challenge expires. The idea comes from [Sealed Message](#ideas-from-other-hack-154-teams).

### The page

- **Nothing leaves your browser.** A strict Content Security Policy allows files from this site only: no outside scripts, fonts, analytics or network calls.
- **No HTML injection.** The page writes text with `textContent` only. [Trusted Types](https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API) is enforced in browsers that support it, such as Chrome and Edge, and its one policy allows exactly two scripts: the prover and verifier workers.
- **Proofs run in background workers**, so the page stays responsive.
- **Where things are kept:** the credential in this browser's IndexedDB (the "Forget it" button deletes it); the website's challenge and used one-time numbers in this tab's session storage.
- **Known gap:** GitHub Pages cannot send HTTP headers, so the policy is a `<meta>` tag, and that does not cover the workers. The workers load files from this site only (snarkjs, the circuit and the keys), and every one is listed with its hash in `docs/manifest.json` (see [Check it yourself](#check-it-yourself)).

### Supply chain

- Exact versions only: `snarkjs` 0.7.6, `circomlib` 2.0.5, `circomlibjs` 0.1.7, installed with `--ignore-scripts`.
- `npm audit signatures`: 107 packages had verified registry signatures and 12 had verified attestations in the local check.
- [OSV](https://osv.dev) lists no advisories for the three pinned packages.
- `npm audit` lists 19 advisories (4 high) in **Node-side tooling only**: the snarkjs command-line tool's dependencies (`bfj`, `jsonpath`, `underscore`) and `ethers`/`ws` under `circomlibjs`. None of these packages is in the browser bundle; a search of `docs/vendor/snarkjs.min.js` finds none of them. They run only on the build machine.
- The Over18 page loads one third-party file, `snarkjs.min.js`, copied byte for byte from the pinned npm package and served from this site, not a CDN.
- circom 2.2.3 is built from source at tag `v2.2.3` (commit `ad44e915a12bb047b05745c2884aad9cc8326bc6`). The `circom` package on npm is the old 1.x compiler and is never used.

## Tests

`npm test` makes real proofs from the files the website serves, and tries each cheat we know:

| Promise or attack | Result |
|---|---|
| An adult proves; the website accepts; public values come in the agreed order | accepted |
| The same proof on another website | rejected |
| The same proof with a new one-time number (a replay) | rejected |
| A tampered proof | rejected |
| Someone who turns 18 tomorrow | no proof possible |
| What the website receives contains no birthdate and no signature | checked |
| Someone who turns 18 today | accepted |
| A 14-year-old | no proof possible |
| A signed credential with a different birthdate swapped in | no proof possible |
| A credential from an attacker's own issuer key | rejected by the website |
| A softer cutoff chosen by the phone | rejected by the website |
| The bar asks for 21 or older: Alex proves it; Sam, who turns 18 that day, cannot make a proof | accepted; no proof possible |
| Sam's 18+ proof sent where 21+ is required | rejected by the website |
| A birthdate that wraps around the field (`p - 1`) | blocked by the range check |
| The cutoff is today minus 18 years (21 for the bar); on Feb 29 it is Feb 28 of that earlier year | checked |
| A challenge expires after 10 minutes: fresh, just under, just over, and with no time on it (a fixed clock, no waiting) | checked |

The first five run for both Groth16 and PLONK. All 18 Over18 tests passed.

Speed on an Apple silicon laptop, one thread: Groth16 proves in about 1.5 s and PLONK in about 16 s. Checking a proof takes well under a second.

## Two proof systems

| | Groth16 (default) | PLONK |
|---|---|---|
| Proving key | 4.8 MB | 72 MB |
| Proof time (laptop) | about 1.5 s | about 16 s |
| Setup | needs a circuit-specific secret. One person made it with one contribution and cannot prove the secret was destroyed: trust that person or use PLONK | no setup secret: anyone can rebuild the key and get the same bytes |

Both use the public Hermez powers-of-tau file (`powersOfTau28_hez_final_15.ptau`), checked against the BLAKE2b-512 hash in the snarkjs README.

## Limits

- **The issuer key is public.** Anyone can make a credential for any birthdate. That is on purpose, so anyone can try the demo, and it is the biggest gap between this demo and a real age check.
- **The curve is BN254,** which the Ethereum Foundation now says to treat as insecure. See [The BN254 warning](#the-bn254-warning).
- **The issuer still saw the birthdate,** once, when it signed. The website never does.
- **Credentials can be lent.** A proof shows that someone holds a credential that meets the rule, not that the person holding the phone is that person.
- **Groth16 needs trust in its setup** (see above). PLONK does not.
- **The website is a panel on the page.** It shows what a real site would learn. Its memory of used one-time numbers lasts for one browser tab.
- **No revocation:** a stolen or wrongly issued credential cannot be cancelled.
- **Not audited.** Built in one day. It does not replace the [EU age verification blueprint](https://ageverification.dev), Google's [longfellow-zk](https://github.com/longfellow-zk/longfellow-zk) or [Self](https://github.com/selfxyz/self).

## Check it yourself

- **On the page:** the "Hash the files this page uses" button re-hashes every file the page loaded and compares each with `docs/manifest.json`. (It skips the 72 MB PLONK key; rebuild that one, below.)
- **Reproducible build:** rebuilding the circuit gives a byte-identical `over18.wasm` and PLONK key. The Groth16 key cannot be rebuilt (it holds a random contribution), but `snarkjs zkey verify` confirms it matches this circuit and the public ptau file.
- **Hashes (SHA-256) of the cryptographic files:**

| File | Bytes | SHA-256 |
|---|---|---|
| `docs/zk/over18.wasm` | 2,574,706 | `37226d31bc50927599d182c90362ab1b570bb321419022460c754f733e076085` |
| `docs/zk/over18_plonk.zkey` | 71,553,228 | `ce0456f5a2fb81741a0f77e7e86beac4b3e30dc8329501d7e97d82d85f07b8a2` |
| `docs/zk/verification_key_plonk.json` | 2,050 | `c3afbfe5e6efce960051554a83a81c16646df42caa092653fbe2bddb2e251ae7` |
| `docs/zk/over18_groth16.zkey` | 4,832,140 | `d80e676f905cfae6d93d3766ed0fbc1597930349244ccdfbfeff6e7946eaa823` |
| `docs/zk/verification_key_groth16.json` | 3,660 | `622e8d6488c71bf5b4e4abd4956d6cd26f1c80397a2361abfecd0bd57a72b7d3` |
| `docs/vendor/snarkjs.min.js` | 688,758 | `3f61bbd9ac0a10173902eaef65b510fa4e9a2c057f759c7f18a6d0446b20fd06` |
| `circuits/over18.circom` (the circuit source) | 4,158 | `ccba8a3bc195a9ca8a13045f80255895403ed66a6660e6e00beaaa626b33d7bd` |

A source hash alone does not prove a key was made from that source; the rebuild and `snarkjs zkey verify` above check that. Recording it is an idea from [Sealed Message](#ideas-from-other-hack-154-teams).

## Build it yourself

You need Rust (`cargo`), Node 20.19 or newer, and Python 3.

```sh
# 1. circom 2.2.3 and circomspect 0.9.0, built from source
git clone --depth 1 --branch v2.2.3 https://github.com/iden3/circom.git circom-src
git -C circom-src rev-parse HEAD      # expect ad44e915a12bb047b05745c2884aad9cc8326bc6
cargo install --locked --path circom-src/circom --root ./toolchain
cargo install --locked circomspect --version 0.9.0 --root ./toolchain

# 2. JavaScript packages: exact versions, no install scripts
npm ci --ignore-scripts

# 3. Compile the circuit, check the ptau hash, make the PLONK key
CIRCOM=./toolchain/bin/circom npm run build:circuit
shasum -a 256 docs/zk/over18.wasm docs/zk/over18_plonk.zkey   # compare with the table above

# 4. Static analysis
./toolchain/bin/circomspect -L node_modules circuits/over18.circom

# 5. Confirm the Groth16 key matches the circuit and the ptau file
npx --no-install snarkjs zkey verify build/over18.r1cs build/powersOfTau28_hez_final_15.ptau docs/zk/over18_groth16.zkey

# 6. Tests, then the proof at http://127.0.0.1:8154/over18.html
npm test
npm run serve
```

To make your own Groth16 setup instead of trusting ours, run `bash scripts/groth16-setup.sh --replace`. After any change under `docs/`, run `npm run manifest` to refresh the hash list.

## Files

| Path | What it is |
|---|---|
| `circuits/over18.circom` | the circuit: every rule the proof enforces |
| `scripts/build-circuit.sh` | compile, check the ptau hash, make the PLONK key |
| `scripts/groth16-setup.sh` | the one-time Groth16 setup |
| `scripts/issue.mjs` | Demo DMV: signs the made-up people with the public test key |
| `scripts/manifest.mjs` | writes `docs/manifest.json` (hash of every served file) |
| `test/over18.test.mjs` | the tests above |
| `docs/` | the website (GitHub Pages serves this folder) |
| `docs/js/app.js` | the four steps on the page |
| `docs/js/prover.worker.js`, `docs/js/verifier.worker.js` | proof and check, in background workers |
| `docs/js/fields.js` | dates, cutoff, website hash and public values, shared by the page and the tests |
| `docs/js/challenge.js` | the 10-minute expiry on each challenge, shared by both demos and the tests |

## Over18 credits

Built on [circom](https://github.com/iden3/circom), [circomlib](https://github.com/iden3/circomlib), [circomlibjs](https://github.com/iden3/circomlibjs) and [snarkjs](https://github.com/iden3/snarkjs) by iden3, the Hermez powers-of-tau ceremony, and [circomspect](https://github.com/trailofbits/circomspect) by Trail of Bits.

## License

Copyright © 2026 Wilson Wu. The [MIT License](LICENSE) covers the original source code, documentation and illustrations, including the eleven interactive prototypes and the native SQLite and Rust examples. Keep the copyright and permission notice with copies or substantial portions of this material.

**Over18 Proof.** The original source is available separately under MIT. The combined [Over18 demo](docs/over18.html), including its bundled proof library and compiled circuit, is distributed under [GPL-3.0](docs/vendor/COPYING-snarkjs.txt). The eleven-idea explorer links to that separate page and does not load its proof libraries.

- [Over18 browser source](docs/js/), [circuit](circuits/over18.circom), [build scripts](scripts/), [locked packages](package-lock.json) and [build instructions](#check-it-yourself).
- GPL-3.0 dependency sources at the versions used here include [snarkjs 0.7.6](https://github.com/iden3/snarkjs/tree/9a8f1c0083d18b9b5e18f526cfd729e7259423be), [circomlib 2.0.5](https://github.com/iden3/circomlib/tree/cff5ab6288b55ef23602221694a6a38a0239dcc0) and [circomlibjs 0.1.7](https://github.com/iden3/circomlibjs/tree/4f094c5be05c1f0210924a3ab204d8fd8da69f49).

**Case Count Proof.** The same arrangement as Over18 Proof. The original source is available under MIT. The combined [Case Count Proof demo](docs/caselog/), including its bundled proof library and compiled circuit, is distributed under [GPL-3.0](docs/vendor/COPYING-snarkjs.txt). Its source is the [page and scripts](docs/caselog/), the [circuit](circuits/caselog.circom), the [build](scripts/build-caselog.sh) and [issue](scripts/issue-caselog.mjs) scripts and the [tests](test/caselog.test.mjs).

**Third-party materials** retain their own terms. The explorer bundles [Microsoft SEAL](docs/lab/vendor/SEAL-LICENSE.txt), [node-seal](docs/lab/vendor/node-seal-LICENSE.txt), [noble-post-quantum](docs/lab/vendor/noble-post-quantum-LICENSE.txt) and [noble-hashes](docs/lab/vendor/noble-hashes-LICENSE.txt) under their respective MIT notices. Every page is set in [Libre Franklin](docs/fonts/libre-franklin/OFL.txt), Regular and Bold, served from this site under the SIL Open Font License 1.1 ([source note](docs/fonts/libre-franklin/SOURCE.txt)). The explorer's build still copies [Public Sans](docs/lab/vendor/public-sans-LICENSE.txt), also under the SIL Open Font License 1.1, though no page uses it now.
