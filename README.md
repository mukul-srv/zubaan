<div align="center">

<img src="docs/readme/hero.svg" alt="Zubaan, ज़ुबान ही समझौता: your word is the agreement. Sunnu, an oxblood radio with knob eyes, listens; a paper tape from his grille reads 800 रोज़, 6 दिन" width="100%">

<br>

**A worker and an employer agree on a job by talking. Zubaan turns that talk into terms, gets each person's *haan* in their own voice, seals it, and then keeps the hisaab (days worked, money paid, money still due) on a tamper-evident chain that either side can check. Everything runs on the phone.**

<br>

![docker compose up](https://img.shields.io/badge/docker%20compose%20up-port%203000-7A1F1A?style=flat-square)
![no .env, no keys](https://img.shields.io/badge/no%20.env-no%20keys-1E1712?style=flat-square)
![14 Indian languages](https://img.shields.io/badge/languages-14%20Indian-B8893B?style=flat-square)
![on-device AI](https://img.shields.io/badge/AI-on%20device%20first-1E1712?style=flat-square)
![works offline](https://img.shields.io/badge/works-offline-1F8A4C?style=flat-square)
![Android + iOS](https://img.shields.io/badge/apps-Android%20%2B%20iOS-1E1712?style=flat-square)
![204 unit tests](https://img.shields.io/badge/unit%20tests-204%20passing-176B3A?style=flat-square)

[Run it](#run-it-in-one-command) · [Tour](#the-90-second-tour) · [How it works](#how-it-works) · [Hisaab](#hisaab-the-account-after-the-handshake) · [Trust](#why-the-record-can-be-trusted) · [Measured](#measured-not-claimed) · [Architecture](#architecture) · [Docker](#docker) · [Mobile apps](#mobile-apps-android--ios) · [Landing site](#landing-site) · [Limits](#what-it-does-not-do)

</div>

## Run it in one command

```bash
docker compose up --build
```

Open **http://localhost:3000** for the app and **http://localhost:3000/site/** for the landing page. It needs no `.env`, keys or accounts. The first cold build takes about a minute and a half; after that, `docker compose up --wait` reports healthy in about 3 seconds (see [Docker](#docker)).

| | |
| --- | --- |
| **Live** | https://zubaan-lovat.vercel.app is the landing page; the app is at **`/app`**. Same code; the hosted copy adds natural Sarvam voices through `/api/tts`. |
| **Phones** | Every CI run builds an Android APK and an iOS simulator app ([Mobile apps](#mobile-apps-android--ios)). |

```bash
npm install && npm run dev      # http://localhost:3000 (landing page at /site/)
npm test                        # 204 unit tests
npm run test:e2e                # 33 browser tests (Playwright, emulated Pixel 7)
npm run eval                    # parser accuracy on the labelled and holdout sets
```

## The 90-second tour

No microphone or second person is needed for steps 1 to 3.

1. Open the app and tap **Try with sample data** (Hinglish: *Namoona data se dekhein*). Home becomes a dashboard: **₹1,800 still to pay**, work done this week, the next payment day, and three running agreements tagged SAMPLE.
2. Open **Ramesh ↔ Sharma**. The hisaab says *3.5 of 6 days × ₹800 = ₹2,800, paid ₹1,000 (advance) → ₹1,800 due*, and *✓ the account chain checks out: 5 entries, linked to the agreement, sealed by phone XXXX-XXXX*.
   - Tap **Say it** and say *"aaj kaam kiya"*, or tap **Worked today**. A work day counts against the employer, so the app asks **Sharma** to say *haan*.
   - Tap **Payment made**. Money counts against the worker's claim, so **Ramesh** must confirm.
   - Tap **This is wrong** on a row. The row is never erased: a *cancelled* row is added, and the other party must agree to it.
   - **Paper / PDF** prints the agreement and account as an A4 paper: terms, who agreed and how, every row with who confirmed it, a dues statement for a dispute, both fingerprints and a QR code.
3. Open the **Ask** tab and type or say *"Ramesh ka kitna baaki hai?"*, *"agla paisa kab?"* or *"is hafte kitna kaam hua?"*. The answers come from the records. A test proves that every rupee amount in an answer is a number the records hold.
4. The real thing (Chrome or Edge, microphone allowed): **Start talking** → Zubaan introduces itself, each person says *"Main …, haan theek hai"* → talk about the job, or just say the agreed terms once → check the terms → **each says *Haan* and only their own voice counts** → send the copy on WhatsApp or Telegram.
5. **Verify** tab: paste the shared message. The receipt code (`ZB1.`) or the account statement (`ZBH1.`) is re-checked: fingerprint, phone signature, and every row of the chain.

Any screen opens directly for a demo: `/#/dashboard`, `/#/listening`, `/#/check`, `/#/agree`, `/#/receipt`, `/#/hisaab`, `/#/ask`, `/#/verify`, `/#/paper` … (on the hosted copy, prefix `/app`).

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/readme/screens/home.webp" alt="Home dashboard: still to pay 1,800, work this week, next payment, a new-agreement card with the microphone"><br><sub><b>Home</b>: what is still due</sub></td>
    <td align="center" width="25%"><img src="docs/readme/screens/listening.webp" alt="Listening: Sunnu the radio with his antenna up, the live transcript and the listening pill"><br><sub><b>Listening</b>: Sunnu's antenna is up</sub></td>
    <td align="center" width="25%"><img src="docs/readme/screens/agree.webp" alt="Both say yes: each party's turn, only their enrolled voice counts"><br><sub><b>Both say yes</b>: one voice each</sub></td>
    <td align="center" width="25%"><img src="docs/readme/screens/hisaab.webp" alt="Hisaab of Ramesh and Sharma: 1,800 due, 3.5 of 6 days, say it, worked today, payment made"><br><sub><b>Hisaab</b>: the account after</sub></td>
  </tr>
</table>

<details>
<summary><b>More screens</b> (check, receipt, ask, verify, paper, Hindi)</summary>
<br>
<table>
  <tr>
    <td align="center" width="33%"><img src="docs/readme/screens/check.webp" alt="Check the terms: the read-back, hear again or slowly, what the on-device AI understood"><br><sub>Check the terms</sub></td>
    <td align="center" width="33%"><img src="docs/readme/screens/receipt.webp" alt="Agreement receipt: matches this phone's record, unchanged since it was saved; terms; send a copy"><br><sub>Receipt</sub></td>
    <td align="center" width="33%"><img src="docs/readme/screens/ask.webp" alt="Ask Zubaan: ask by voice or type; example questions"><br><sub>Ask Zubaan</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/screens/verify.webp" alt="Check a receipt: paste the message or code; check an evidence pack"><br><sub>Verify</sub></td>
    <td align="center"><img src="docs/readme/screens/paper.webp" alt="Printable paper: print or save as PDF, evidence pack, the agreement with a QR code"><br><sub>Paper and evidence pack</sub></td>
    <td align="center"><img src="docs/readme/screens/home-hindi.webp" alt="Home dashboard in Hindi: देना बाकी ₹1,800"><br><sub>Home in हिंदी</sub></td>
  </tr>
</table>
</details>

## Why it exists

Most of India's workforce is hired by word of mouth. 31.38 crore unorganised workers had registered on the government's e-Shram portal by 27 November 2025 ([PIB, via All India Radio](https://www.newsonair.gov.in/government-says-31-crore-unorganised-and-5-lakh-gig-workers-now-on-e-shram-portal)). In PLFS 2023-24, 19.8% of workers were casual labourers, and even among regular wage and salaried employees **58% had no written job contract** ([PLFS annual report, July 2023 – June 2024](https://ruralindiaonline.org/en/library/resource/periodic-labour-force-survey-plfs-annual-report-july-2023-june-2024/)).

So a painter, a cook or a mason agrees "800 roz, 6 din, paisa Shanivar ko" out loud, and that is the whole contract. When the payment comes up short, it is one person's word against the other's. Nobody writes it down because writing is slow, literacy varies, and paperwork feels like distrust.

Zubaan keeps the thing people already do, a spoken agreement, and makes it count. Nobody fills in a form, creates an account or needs a server. It needs both people's voices, and it stays on the phone.

## How it works

<p align="center"><img src="docs/readme/flow.svg" alt="Six steps. 1 Speak: each says name and a yes (recording consent), then talk or say the terms once. 2 Terms: drafted on the phone, grounded in what was said, read back. 3 Each says haan: only the enrolled voice counts. 4 Seal: SHA-256 fingerprint signed by the phone's key, 8-second undo. 5 Share on WhatsApp or Telegram with a ZB1 code. 6 Hisaab: rows confirmed by the person they count against." width="100%"></p>

**Hearing and understanding happen on the device first.**

| Step | iPhone | Android | Browser |
| --- | --- | --- | --- |
| Hearing | Apple on-device speech recogniser | Google on-device speech recogniser | Web Speech API |
| Understanding | Apple Foundation Models (iOS 26+) | Gemini Nano (ML Kit GenAI) | Chrome built-in AI (Gemini Nano) |
| Fallback | offline rules | offline rules | offline rules (or your own Groq/OpenAI key, off by default) |

Every model answer goes through a **grounding check** (`src/services/parser/validate.ts`): any amount, date or name that was never spoken is dropped, so no model can invent a term. Without a model, the draft is marked **Basic extraction** and people are asked to check every term.

<details>
<summary><b>The state machine</b> (<code>src/machine/pactMachine.ts</code>, tested on its own)</summary>
<br>

| From | To | When |
| --- | --- | --- |
| `IDLE` | `ENROLL` | Start talking |
| `ENROLL` | `LISTENING` | both gave their name and a yes |
| `LISTENING` | `PARSING` | the conversation ends (or goes quiet) |
| `PARSING` | `CHECK` | draft terms + read-back |
| `CHECK` | `AGREE` | all required terms present |
| `AGREE` | `SEALING` | worker **and** employer said haan, voices matched |
| `SEALING` | `CONFIRMED` | the 8 s undo window passed |
| `SEALING` | `AGREE` | undo |
| `CONFIRMED` | `HISAAB` | rows confirmed by the party they count against |
| `HISAAB` | `HISAAB` | work day / payment / cancel |

</details>

<details>
<summary><b>Bringing the phone out without it feeling like distrust</b></summary>
<br>

Asking "can I record you?" in the middle of a deal at a labour chowk reads as distrust, and the worker pays for that. Zubaan is designed so that nobody has to ask:

- **The phone does the asking.** Zubaan introduces itself in a neutral voice: it records only on this phone, and both people get a copy. Then it asks each person for their name and a yes ("Main Ramesh, haan theek hai").
- **After the deal, not during it.** People can talk it through with the phone listening, or, once they have agreed, just say the terms once. That is the familiar *pakki baat* ritual, and it means the haggling never has to be recorded.
- **Something for both sides.** The worker gets proof of days and wages. The employer gets a receipt for every payment and advance. A "How to bring it up" card on Home gives each side a natural line to say.
- **A natural yes counts.** "Haan, koi dikkat nahi" is a yes, not a refusal.

The research behind this (labour chowks, contractor hazri apps, UPI soundboxes, the 2025 labour codes, DPDP, BSA §63) and what we chose not to build: [`docs/research/NATURAL_ADOPTION.md`](docs/research/NATURAL_ADOPTION.md).

</details>

## Hisaab: the account after the handshake

An agreement is where the disputes *start*: the advance that "was never given", the day that "was a half day", the balance nobody wrote down. Each agreement in Zubaan has its own account.

| | |
| --- | --- |
| **Say it or tap it** | *"Aaj kaam kiya"*, *"do din kaam hua"*, *"500 advance diya"*, *"कल 800 रुपये मिले"*, or *"aaj kaam kiya aur 300 kharchi mili"* (which gives two rows). `src/services/ledger/spoken.ts` understands Hinglish, Hindi and English, half days, yesterday and the day before, and weekdays. |
| **Confirmed by the person it counts against** | A payment is confirmed in the **worker's** voice; a work day in the **employer's**. The voice is matched against the sample each person gave when they agreed to be recorded, so neither side can add an entry in their own favour while the other is away. |
| **Append-only** | Rows are never edited. A mistake is fixed with a *cancel* row that points at the old one; the other party must agree, and both rows stay visible, struck through. |
| **Chained to the agreement** | The first row stores the agreement's SHA-256 fingerprint, and each later row stores the hash of the row before it. Every row is signed with the phone's ECDSA key. Change an amount, drop a row or reorder rows and the check names the first row that breaks (`src/services/ledger/chain.ts`). |
| **Every number is computed, never stored** | What is earned (days × rate, months × rate, or job done), what is paid, advances, the balance and the next payment day ("Shanivar", "har mahine ki 5 tareekh", in any of the 14 languages) are all derived from the rows (`src/services/ledger/derive.ts`). |
| **Shareable proof** | **Send the account** writes a plain message (every row, the totals) plus a `ZBH1.` code. On the other person's phone, **Verify** re-walks the receipt and the whole chain and says whether their phone holds the same account, a longer one, or a different one. |
| **Paper for a dispute** | A printable A4 paper with the terms, consent, every row and its confirmer, the dues line (*"Sharma owes Ramesh ₹1,800, according to the entries up to …"*), signature or thumbprint lines, both hashes, the phone seal and a QR code. It is written in the reader's language with English underneath, for a labour office or union. |

### Ask Zubaan

A read-only helper on the **Ask** tab, by voice or text: *"Ramesh ka kitna baaki hai?"*, *"रमेश ने कितने दिन काम किया?"*, *"When is the next payment?"*, *"is hafte kitna kaam hua?"*, *"kitne samjhaute chal rahe hain?"*

- Questions are read by rules on the device (`src/services/ask/ask.ts`). Names match in any script, so *रमेश* finds *Ramesh*.
- Answers are fixed sentence templates filled from computed hisaabs, so the helper **cannot write a row or say a number the records do not hold**. `ask.test.ts` checks every rupee figure in every answer, in three languages, against the records.
- It says so when it does not know a name or a question, and it offers **Open account** for the agreement an answer is about.

## Why the record can be trusted

<p align="center"><img src="docs/readme/trust.svg" alt="The sealed receipt holds a SHA-256 fingerprint of terms, consent, audio digest and history, signed with the phone's ECDSA key. Each hisaab row points at the one before it and is confirmed by voice. If row 3 is edited from 500 to 5,000 rupees the chain breaks at row 3. The other phone recomputes the fingerprint, checks the signature and re-walks every row." width="100%"></p>

- **No tap consent for real agreements.** A tap can be faked by whoever holds the phone. The final *haan* is accepted only from the matching enrolled voice (MFCC + pitch signature, `src/services/voice/signature.ts`). If the words are misheard but the voice matches, a button can confirm it, and the clip is kept as proof.
- **The fingerprint covers everything that was agreed.** `SHA-256(terms, consent, audio digest, history)`, signed with ECDSA P-256 by a non-extractable key on the phone.
- **The phone that sealed it is named.** Receipts carry the signing key's short id. An edited and re-hashed receipt fails the check, and a re-signed forgery shows a different phone id.
- **Chain of custody.** Every agreement keeps an append-only, signed trail of what happened to its proof after sealing: copy sent (and how), statement sent, printed, evidence pack made, backed up, restored. A clock moved back between entries is flagged. Contents are never logged, only events.
- **Evidence pack for a labour office or lawyer.** One ZIP with the receipt, account, custody trail, every recording, what Zubaan checked, `SHA256SUMS` (so `sha256sum -c` works without Zubaan) and the hash values the **Section 63(4) Bharatiya Sakshya Adhiniyam** certificate asks for. It can go straight to the worker on WhatsApp, and anyone can re-check a received pack in Zubaan (Check → evidence pack), including one whose checksum list was forged. Details: [`docs/SECURITY.md`](docs/SECURITY.md).
- **Honest wording.** A signature shows which phone made a record and that it was not changed afterwards. It does not show who owns the phone, and the app says so on the receipt.

## Measured, not claimed

| What | Result | How |
| --- | --- | --- |
| Rule parser, labelled set (61 conversations, 488 fields) | **92.6%** of fields, **0 wrong wages** (was 87.5% and 14 before the parser fixes) | `npm run eval` → [`docs/eval/parser-results.md`](docs/eval/parser-results.md) |
| Rule parser, **unseen holdout** (40 conversations written blind, never used for tuning) | **75.3%** of fields, wage correct **92.5%**, 2 wrong wages (the parser before the fixes: 70.6%, 5) | `npm run eval` → [`docs/eval/holdout-results.md`](docs/eval/holdout-results.md) |
| Weakest field on unseen data | names, 47.5%: why the on-device AI comes first and missing names only warn | same |
| Voice match (synthesised speech, 5 phrases × 3 speeds, clean and at 15 dB SNR) | 72/72 genuine attempts accepted, 0/144 impostor attempts accepted (**not human data**; field kit included) | `src/services/voice/tts-eval.test.ts`, [`FIELD_TEST_PROTOCOL.md`](docs/ux/FIELD_TEST_PROTOCOL.md) |
| Unit tests | **204 passing** in 23 files (parser, state machine, ledger, chain tampering, statements, Ask, locales) | `npm test`, re-run 2026-12-01 |
| Browser tests | 33 (fake microphone, scripted recogniser, on-device AI mock, axe accessibility) | `npm run test:e2e`; count as of 2026-12-01 |
| First-load JavaScript | **205 KB gzip** with the Sunnu restyle (195 KB before it, 327 KB before languages were split out): each language is its own ~10 KB file, rarely used screens load on demand | `gzip -9` of `dist/assets/app-*.js` after `npm run build`, 2026-12-01 |
| Docker | cold build ~76 s, healthy ~3 s after `up`, 84 MB image, non-root, read-only | CI job summary, as of 2026-12-01 (before the landing site was added) |

The parser numbers were re-run on 2026-12-01. The two sets were written by different people (agents) at different times. The holdout labels were written without reading the parser or the first set, and the parser fixes were made without looking at the holdout. Both numbers are reported because the first one alone flatters the parser.

<details>
<summary><b>Features</b>, area by area</summary>
<br>

| Area | What you get |
| --- | --- |
| Agreement | Hands-free listening pill with a real waveform; ends itself when the talk goes quiet; per-party language; read-back; editable terms; conflicting-amount prompt; payment day required (or "decide later"); renew / amend with a diff |
| Consent | Voice enrolment = recording consent; final *haan* matched to the enrolled voice; refusals, wrong voices and edits are logged into the sealed history; 8 s undo (doubled with "more time") |
| Hisaab | Voice or tap entries; confirmed by the party it counts against; cancel rows; chained + signed; computed balance, advances, progress and next payment day; shareable `ZBH1` statement; printable paper with dues statement |
| Home | Still to pay, paid ahead, work this week, next payment day, running agreements with progress |
| Ask | Read-only voice/text questions answered from the records |
| Verify | Paste a message, or scan a QR where the browser supports it (Android Chrome): receipt (`ZB1`) or full account (`ZBH1`), compared with what this phone holds; re-check a received evidence pack |
| Sunnu | The radio that listens is always on screen in a fixed slot (header, hero or corner) and never covers text or amounts. His grille follows the real microphone level only, his antenna rises while listening, and reduced motion shows still poses |
| Languages | Hinglish, हिंदी, English, বাংলা, मराठी, ગુજરાતી, ਪੰਜਾਬੀ, தமிழ், తెలుగు, ಕನ್ನಡ, മലയാളം, ଓଡ଼ିଆ, اردو, অসমীয়া, switched from a tuning dial; "show English too"; natural Indian voices (Sarvam) on the hosted app, never an American voice for Indian text |
| Phone | Installable web app that opens offline; Android + iOS apps with native speech and on-device AI plugins; app lock (PIN); hide amounts on shared phones; backup / restore; **What works on this phone** panel |
| Try it | Sample data in one tap (tagged SAMPLE everywhere, removed in one tap); practice runs that are never saved; every screen reachable by URL |

</details>

## Architecture

<p align="center"><img src="docs/readme/architecture.svg" alt="On the phone: hearing feeds the pactMachine state machine; understanding tries phone AI, then Chrome AI, then an opt-in cloud key, then offline rules, behind a grounding check; voice signature, seal and hisaab; localStorage for agreements and rows, IndexedDB for recordings and the signing key; a signed custody trail. Outside, all optional: service worker, the hosted /api/tts voice, WhatsApp or Telegram to Verify on the other phone, and the evidence pack." width="100%"></p>

There is no Zubaan backend. The Docker image is a static web server. The only optional network calls are the browser's own speech service, a cloud model *you* switch on with your own key, and the hosted natural voice, which receives only the sentence being spoken. The app says which of these apply, on Home and in the consent step.

<details>
<summary><b>Repo map</b></summary>
<br>

| Path | What |
| --- | --- |
| `src/machine/` | The agreement state machine and its tests |
| `src/services/ledger/` | Hisaab: chain, derived numbers, spoken entries, statements, wording, voices |
| `src/services/ask/` | Ask Zubaan (read-only question answering) |
| `src/services/parser/` | Offline rule parser, dictionaries, grounding check, **eval** (labelled + holdout sets) |
| `src/services/understanding/` | On-device / cloud engine chain and prompts |
| `src/services/voice/` | Voice signatures (enrol, match, distinctness) |
| `src/services/receipt/`, `certificate/` | Fingerprint, ECDSA signing, ZB1/ZBH1 codes, QR, certificate image |
| `src/services/sample/` | One-tap sample data |
| `src/mascot/` | Sunnu: his SVG, poses and rig |
| `src/screens/`, `src/components/` | One screen per state or view; shared UI |
| `src/i18n/` | 14 languages: core copy inline, 11 lazily loaded locale files, spoken-text helpers |
| `src/platform/`, `android/`, `ios/` | Capacitor adapters and native plugins (`OnDeviceAI`, `ZubaanSpeech`) |
| `site/` | The landing page (second Vite entry) |
| `public/fonts/` | Anek Latin and Anek Devanagari (OFL), self-hosted |
| `api/tts.ts` | Vercel function for natural Indian voices (key stays on the server) |
| `e2e/` | Playwright: fake microphone + scripted recogniser, on-device AI mock, accessibility (axe) |
| `docs/eval/`, `docs/ux/`, `docs/pitch/` | Accuracy reports, UX research and validation, pitch deck |
| `docs/readme/` | The images on this page; `src/build.mjs` redraws the diagrams |

</details>

## Docker

```bash
docker compose up --build --wait     # returns when the health check passes
curl localhost:3000/healthz          # ok
curl localhost:3000/version.json     # {"app":"zubaan","sha":"<commit>","built":"…"}
```

The app is at `/` (and `/app`), the landing page at `/site/`.

| | |
| --- | --- |
| **Build** | `node:24-alpine`. The dependency layer is cached until `package*.json` change, the npm download cache survives rebuilds, and a flaky network gets three tries. The build copies only what it reads (`.dockerignore` keeps docs, native apps and tests out of the context). |
| **Assets** | Pre-gzipped at build time and served with `gzip_static`; hashed files cached for a year (`immutable`), everything else revalidated; missing assets are real 404s, not the app shell. |
| **Runtime** | `nginx-unprivileged` as uid 101; `read_only: true` with tmpfs for nginx's scratch dirs; all Linux capabilities dropped; `no-new-privileges`. |
| **Headers** | Content-Security-Policy (scripts from this origin only, `frame-ancestors 'self'`), `X-Frame-Options: SAMEORIGIN` (only the landing page on the same origin can frame the app), `nosniff`, Referrer-Policy, COOP, a Permissions-Policy that allows the microphone and nothing else sensitive. |
| **Health** | `HEALTHCHECK` in the image and in compose (`start_interval: 1s`), so `docker compose up --wait` returns as soon as it is ready. |
| **Provenance** | OCI labels and `GIT_SHA` → `/version.json`, so you can check a running server matches the repo. |

CI builds the image cold with no `.env`, starts it with `--wait`, smoke-tests it (health, deep links, `/version.json` commit, CSP present, uid 101, the test seam absent from the bundle), writes build time, start time and image size to the job summary, then runs the browser suite against a test build.

<details>
<summary><b>Optional settings</b> (all in <code>.env.example</code>; none are needed)</summary>
<br>

| Variable | Where | What |
| --- | --- | --- |
| `VITE_PUBLIC_URL` | build | Hosted address: shared receipts get a tap-to-verify link, and the native apps use its natural voice |
| `VITE_DEFAULT_LLM_PROVIDER`, `VITE_GROQ_API_KEY`, `VITE_OPENAI_API_KEY` | build | Cloud model defaults. `VITE_*` values end up in the public JavaScript: prefer entering a key in the app's Settings, which stores it only in that browser |
| `SARVAM_API_KEY`, `SARVAM_SPEAKER`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` | Vercel only | Natural voices for `/api/tts`; the key never reaches the browser |
| `GIT_SHA` | build | Shown in `/version.json` |

</details>

## Mobile apps (Android & iOS)

The same code ships as native apps through [Capacitor](https://capacitorjs.com). Two in-repo native plugins replace browser APIs that Android's WebView lacks and add the phone's own AI:

| Capability | Browser | Native app |
| --- | --- | --- |
| Speech-to-text | Web Speech API | Android `SpeechRecognizer` / iOS `SFSpeechRecognizer` (`ZubaanSpeech`, on-device preferred, streams real mic levels) |
| Understanding | Chrome built-in AI | Gemini Nano (ML Kit GenAI) / Apple Foundation Models (`OnDeviceAI`) |
| Background listening | Screen wake lock | Microphone foreground service / `audio` background mode |
| Sharing | WhatsApp link, Web Share | WhatsApp app, system share sheet |

```bash
npm run android:apk      # android/app/build/outputs/apk/debug/app-debug.apk (JDK 21 + Android SDK)
npm run ios:open         # Xcode (macOS)
```

CI builds both on every push (an unsigned iOS simulator build on a macOS runner) and uploads them as artifacts. The native apps load the app build (`dist/index.html`) directly, not the landing page. Building them is covered step by step in [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md).

## Landing site

<p align="center"><img src="docs/readme/screens/landing.webp" alt="The landing page: the giant Devanagari headline ज़ुबान ही समझौता, Speak a deal and See the app inside buttons, Sunnu with a sample caption tape, and the tuning band of programmes and 14 language stations" width="100%"></p>

`site/` is a second Vite entry ("Sunnu, the radio that listens") built into the same `dist/`:

- **Where it lives.** On Vercel, `/` is the landing page and the app is at `/app` (`vercel.json`). In Docker the app stays at `/` on port 3000 and the landing page is served at `/site/` (`nginx.conf`).
- **The real app inside.** The phone on the page frames the real app in a same-origin iframe on its demo routes, which is why both hosts send `X-Frame-Options: SAMEORIGIN` and nginx's CSP has `frame-ancestors 'self'`. Nothing else in the CSP was loosened.
- **The tuning band.** Chapters are programmes and languages are stations; tuning re-sets the page's display lines in that language. Try-it takes a spoken, tapped or typed sample deal through four terms, two haans and a ticket. Reduced motion holds still poses; the page is complete without JavaScript.
- **No remote code or fonts.** GSAP and Lenis are installed from npm and bundled; Anek is self-hosted. Licences: [`ATTRIBUTION.md`](ATTRIBUTION.md).

**The look**, shared by the app and the page: warm ivory `#F6F0E4` with a faint paper grain, ink `#1E1712`, oxblood `#7A1F1A` for primary actions, brass `#B8893B` for fine detail, and one accent, signal green `#1F8A4C` (text-safe `#176B3A`), used only for live, listening and sealed. Type is Anek Devanagari and Anek Latin, condensed and heavy for display.

## What it does not do

- **It is not a registered legal contract.** It is a record in both parties' own voices, made to be shown as evidence to a labour office, union or Lok Adalat, and the paper says so.
- **A model never decides a number.** Model output is cross-checked against the transcript; the hisaab and Ask only ever show numbers computed from confirmed rows.
- **It does not prove who owns a phone.** A signature names the phone, not the person. The app says this on every receipt.
- **Voice matching is not yet calibrated on real people.** The thresholds were checked on synthesised voices only. The field-test screen (Settings → Advanced) and `scripts/voice-calibration.mjs` exist to calibrate them with 20+ real pairs.
- **The 11 non-core translations are machine translations** and need native-speaker review. On the landing page, only Hindi, English, Hinglish, Bengali, Marathi and Tamil re-tune; the other stations fall back to English with a note.
- **The native speech plugin's own-mic mode has not yet run on a physical device**; the receipt says "voice matching unavailable" if a phone cannot provide audio.
- **Stored data is not encrypted on the phone.** The PIN lock hides every screen, but someone with the unlocked phone and developer tools could read it (see [`docs/SECURITY.md`](docs/SECURITY.md)).
- **Nothing is backed up to a server**, because there is none. Use Settings → Backup. Sample data and practice runs are never mixed into real records unnoticed.

## Privacy

Recordings, transcripts, agreements and accounts stay on the device (localStorage + IndexedDB). In a browser, speech-to-text uses the browser's own speech service (Google in Chrome, Apple in Safari), which can send audio to that company. The native apps prefer on-device recognition. The optional cloud model receives only the transcript text, after you confirm. The hosted natural voice receives only the sentence being spoken, never a recording, and can be turned off.

## More

- [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md): the complete guide: every feature and how it works, testing, building the APK and iOS app
- [`docs/SECURITY.md`](docs/SECURITY.md): threat model, chain of custody, evidence pack, ethical rules, what is not protected
- [`docs/research/NATURAL_ADOPTION.md`](docs/research/NATURAL_ADOPTION.md): making it feel natural between a worker and a thekedaar (research and design)
- [`docs/eval/`](docs/eval): parser accuracy reports (labelled and holdout) with every failure listed
- [`docs/ux/`](docs/ux): product context, experience architecture, screen specs, interaction state matrix, UX validation, field-test protocol
- [`docs/pitch/`](docs/pitch): pitch deck (HTML and PDF)
- [`ATTRIBUTION.md`](ATTRIBUTION.md): third-party code and fonts used by the landing page and the app
