<div align="center">

<img src="docs/readme/hero.svg" alt="Zubaan (ज़ुबान ही समझौता): your word is the agreement, and the account after it" width="100%">

**A worker and an employer agree on a job by talking. Zubaan turns that talk into terms, gets each person's *haan* in their own voice, seals it, and then keeps the hisaab (days worked, money paid, money still due) on a tamper-evident chain that either side can check.**

`docker compose up` &nbsp; `port 3000` &nbsp; `no .env, no keys` &nbsp; `14 Indian languages` &nbsp; `on-device AI` &nbsp; `works offline` &nbsp; `Android + iOS apps`

[Run it](#run-it-in-one-command) · [90-second tour](#the-90-second-tour) · [How it works](#how-it-works) · [Hisaab](#hisaab-the-account-after-the-handshake) · [Trust](#why-the-record-can-be-trusted) · [Measured](#measured-not-claimed) · [Architecture](#architecture) · [Docker](#docker) · [Limits](#what-it-does-not-do)

</div>

## The problem

Most of India's workforce is hired by word of mouth. 31.38 crore unorganised workers had registered on the government's e-Shram portal by 27 November 2025 ([PIB, via All India Radio](https://www.newsonair.gov.in/government-says-31-crore-unorganised-and-5-lakh-gig-workers-now-on-e-shram-portal)). In PLFS 2023-24, 19.8% of workers were casual labourers, and even among regular wage and salaried employees **58% had no written job contract** ([PLFS annual report, July 2023 – June 2024](https://ruralindiaonline.org/en/library/resource/periodic-labour-force-survey-plfs-annual-report-july-2023-june-2024/)).

So a painter, a cook or a mason agrees "800 roz, 6 din, paisa Shanivar ko" out loud, and that is the whole contract. When the payment comes up short, it is one person's word against the other's. Nobody writes it down because writing is slow, literacy varies, and paperwork feels like distrust.

Zubaan keeps the thing people already do, a spoken agreement, and makes it count. Nobody fills in a form, creates an account or needs a server. It needs both people's voices, and it stays on the phone.

## Run it in one command

```bash
docker compose up --build
```

Open **http://localhost:3000**. It needs no `.env`, keys or accounts. The first cold build takes about a minute and a half. After that, `docker compose up --wait` reports healthy in about 3 seconds (see [Docker](#docker)).

**Live:** https://zubaan-lovat.vercel.app (the same code; the hosted copy adds natural Sarvam voices through `/api/tts`).
**Phones:** every CI run builds an Android APK and an iOS simulator app ([Mobile apps](#mobile-apps-android--ios)).

```bash
npm install && npm run dev      # http://localhost:3000
npm test                        # 204 unit tests
npm run test:e2e                # 33 browser tests (Playwright, emulated Pixel 7)
npm run eval                    # parser accuracy on the labelled and holdout sets
```

## The 90-second tour

No microphone or second person is needed for steps 1–3.

1. Open the app and tap **Try with sample data** (Hinglish: *Namoona data se dekhein*). Home becomes a dashboard: **₹1,800 still to pay**, work done this week, the next payment day, and three running agreements tagged SAMPLE.
2. Open **Ramesh ↔ Sharma**. The hisaab says *3.5 of 6 days × ₹800 = ₹2,800, paid ₹1,000 (advance) → ₹1,800 due*, and *✓ the account chain checks out: 5 entries, linked to the agreement, sealed by phone XXXX-XXXX*.
   - Tap **Say it** and say *"aaj kaam kiya"*, or tap **Worked today**. A work day counts against the employer, so the app asks **Sharma** to say *haan*.
   - Tap **Payment made**. Money counts against the worker's claim, so **Ramesh** must confirm.
   - Tap **This is wrong** on a row. The row is never erased: a *cancelled* row is added, and the other party must agree to it.
   - **Paper / PDF** prints the agreement and account as an A4 paper: terms, who agreed and how, every row with who confirmed it, a dues statement for a dispute, both fingerprints and a QR code.
3. Open the **Ask** tab and type or say *"Ramesh ka kitna baaki hai?"*, *"agla paisa kab?"* or *"is hafte kitna kaam hua?"*. The answers come from the records. A test proves that every rupee amount in an answer is a number the records hold.
4. The real thing (Chrome or Edge, microphone allowed): **Start talking** → Zubaan introduces itself, each person says *"Main …, haan theek hai"* → talk about the job, or just say the agreed terms once → check the terms → **each says *Haan* and only their own voice counts** → send the copy on WhatsApp or Telegram.
5. **Verify** tab: paste the shared message. The receipt code (`ZB1.`) or the account statement (`ZBH1.`) is re-checked: fingerprint, phone signature, and every row of the chain.

Any screen opens directly for a demo: `/#/dashboard`, `/#/hisaab`, `/#/ask`, `/#/paper`, `/#/agree`, `/#/receipt`, `/#/verify` …

<p align="center">
  <img src="docs/readme/screens/home.webp" width="24%" alt="Home dashboard: still to pay, work this week, next payment, running agreements">
  <img src="docs/readme/screens/hisaab.webp" width="24%" alt="Hisaab of Ramesh and Sharma: 1,800 due, progress 3.5 of 6 days, say it button">
  <img src="docs/readme/screens/agree.webp" width="24%" alt="Both say yes: each party's turn, only their enrolled voice counts">
  <img src="docs/readme/screens/ask.webp" width="24%" alt="Ask Zubaan answering how much Ramesh is owed from the records">
</p>

## How it works

<p align="center"><img src="docs/readme/flow.svg" alt="Five steps: both enrol by voice, they talk, terms are drafted and read back, each says haan in their own voice, then the hisaab follows" width="100%"></p>

The flow is an explicit finite-state machine (`src/machine/pactMachine.ts`, tested on its own):

```mermaid
stateDiagram-v2
    direction LR
    [*] --> IDLE
    IDLE --> ENROLL: Start talking
    ENROLL --> LISTENING: both gave their name and a yes
    LISTENING --> PARSING: conversation ends (or goes quiet)
    PARSING --> CHECK: draft terms + read-back
    CHECK --> AGREE: all required terms present
    AGREE --> SEALING: worker AND employer said haan, voices matched
    SEALING --> CONFIRMED: 8 s undo window passed
    SEALING --> AGREE: undo
    CONFIRMED --> HISAAB: rows confirmed by the party they count against
    HISAAB --> HISAAB: work day / payment / cancel
```

**Hearing and understanding happen on the device first.**

| Step | iPhone | Android | Browser |
| --- | --- | --- | --- |
| Hearing | Apple on-device speech recogniser | Google on-device speech recogniser | Web Speech API |
| Understanding | Apple Foundation Models (iOS 26+) | Gemini Nano (ML Kit GenAI) | Chrome built-in AI (Gemini Nano) |
| Fallback | offline rules | offline rules | offline rules (or your own Groq/OpenAI key, off by default) |

Every model answer goes through a **grounding check** (`src/services/parser/validate.ts`): any amount, date or name that was never spoken is dropped, so no model can invent a term. Without a model, the draft is marked **Basic extraction** and people are asked to check every term.

## Bringing the phone out without it feeling like distrust

Asking "can I record you?" in the middle of a deal at a labour chowk reads as distrust, and the worker pays for that. Zubaan is designed so that nobody has to ask:

- **The phone does the asking.** Zubaan introduces itself in a neutral voice: it records only on this phone, and both people get a copy. Then it asks each person for their name and a yes ("Main Ramesh, haan theek hai").
- **After the deal, not during it.** People can talk it through with the phone listening, or, once they have agreed, just say the terms once. That is the familiar *pakki baat* ritual, and it means the haggling never has to be recorded.
- **Something for both sides.** The worker gets proof of days and wages. The employer gets a receipt for every payment and advance. A "How to bring it up" card on Home gives each side a natural line to say.
- **A natural yes counts.** "Haan, koi dikkat nahi" is a yes, not a refusal.

The research behind this (labour chowks, contractor hazri apps, UPI soundboxes, the 2025 labour codes, DPDP, BSA §63) and what we chose not to build: [`docs/research/NATURAL_ADOPTION.md`](docs/research/NATURAL_ADOPTION.md).

## Hisaab: the account after the handshake

An agreement is where the disputes *start*: the advance that "was never given", the day that "was a half day", the balance nobody wrote down. Each agreement in Zubaan has its own account:

- **Say it or tap it.** *"Aaj kaam kiya"*, *"do din kaam hua"*, *"500 advance diya"*, *"कल 800 रुपये मिले"*, or *"aaj kaam kiya aur 300 kharchi mili"* (which gives two rows). `src/services/ledger/spoken.ts` understands Hinglish, Hindi and English, half days, yesterday and the day before, and weekdays.
- **Confirmed by the person it counts against.** A payment is confirmed in the **worker's** voice; a work day in the **employer's**. The voice is matched against the sample each person gave when they agreed to be recorded, so neither side can add an entry in their own favour while the other is away.
- **Append-only.** Rows are never edited. A mistake is fixed with a *cancel* row that points at the old one; the other party must agree, and both rows stay visible, struck through.
- **Chained to the agreement.** The first row stores the agreement's SHA-256 fingerprint, and each later row stores the hash of the row before it. Every row is signed with the phone's ECDSA key. Change an amount, drop a row or reorder rows and the check names the first row that breaks (`src/services/ledger/chain.ts`).
- **Every number is computed, never stored.** What is earned (days × rate, months × rate, or job done), what is paid, advances, the balance and the next payment day ("Shanivar", "har mahine ki 5 tareekh", in any of the 14 languages) are all derived from the rows (`src/services/ledger/derive.ts`).
- **Shareable proof.** **Send the account** writes a plain message (every row, the totals) plus a `ZBH1.` code. On the other person's phone, **Verify** re-walks the receipt and the whole chain and says whether their phone holds the same account, a longer one, or a different one.
- **Paper for a dispute.** A printable A4 paper with the terms, consent, every row and its confirmer, the dues line (*"Sharma owes Ramesh ₹1,800, according to the entries up to …"*), signature or thumbprint lines, both hashes, the phone seal and a QR code. It is written in the reader's language with English underneath, for a labour office or union.

## Why the record can be trusted

```mermaid
sequenceDiagram
    participant W as Worker
    participant E as Employer
    participant P as Phone (Zubaan)
    participant V as Other phone (Verify)
    P-->>W: "Namaste, main Zubaan hoon…" (the phone asks, not either person)
    W->>P: "Main Ramesh, haan theek hai" (voice sample 1)
    E->>P: "Main Sharma, haan theek hai" (voice sample 2)
    W->>E: talk it through, or just say the agreed terms once
    P-->>W: read-back in the worker's language
    P-->>E: read-back in the employer's language
    W->>P: "Haan" (must match sample 1, not sample 2)
    E->>P: "Haan" (must match sample 2, not sample 1)
    P->>P: fingerprint = SHA-256(terms, consent, audio digest, history)
    P->>P: sign fingerprint (ECDSA P-256, non-extractable key)
    Note over P: later: "500 advance diya"
    W->>P: "Haan" (a payment counts against the worker, so the worker confirms)
    P->>P: row.prev = fingerprint, row.hash = SHA-256(row), signed
    P-->>V: WhatsApp: message + ZB1 / ZBH1 code
    V->>V: recompute fingerprint, verify signature, re-walk every row
```

- **No tap consent for real agreements.** A tap can be faked by whoever holds the phone. The final *haan* is accepted only from the matching enrolled voice (MFCC + pitch signature, `src/services/voice/signature.ts`). If the words are misheard but the voice matches, a button can confirm it, and the clip is kept as proof.
- **The phone that sealed it is named.** Receipts carry the signing key's short id. An edited and re-hashed receipt fails the check, and a re-signed forgery shows a different phone id.
- **Chain of custody.** Every agreement keeps an append-only, signed trail of what happened to its proof after sealing: copy sent (and how), statement sent, printed, evidence pack made, backed up, restored. A clock moved back between entries is flagged. Contents are never logged, only events.
- **Evidence pack for a labour office or lawyer.** One ZIP with the receipt, account, custody trail, every recording, what Zubaan checked, `SHA256SUMS` (so `sha256sum -c` works without Zubaan) and the hash values the **Section 63(4) Bharatiya Sakshya Adhiniyam** certificate asks for. It can go straight to the worker on WhatsApp, and anyone can re-check a received pack in Zubaan (Check → evidence pack), including one whose checksum list was forged. Details: [`docs/SECURITY.md`](docs/SECURITY.md).
- **Honest wording.** A signature shows which phone made a record and that it was not changed afterwards. It does not show who owns the phone, and the app says so on the receipt.

## Ask Zubaan

A read-only helper on the **Ask** tab, by voice or text: *"Ramesh ka kitna baaki hai?"*, *"रमेश ने कितने दिन काम किया?"*, *"When is the next payment?"*, *"is hafte kitna kaam hua?"*, *"kitne samjhaute chal rahe hain?"*

- Questions are read by rules on the device (`src/services/ask/ask.ts`). Names match in any script, so *रमेश* finds *Ramesh*.
- Answers are fixed sentence templates filled from computed hisaabs, so the helper **cannot write a row or say a number the records do not hold**. `ask.test.ts` checks every rupee figure in every answer, in three languages, against the records.
- It says so when it does not know a name or a question, and it offers **Open account** for the agreement an answer is about.

## Measured, not claimed

| What | Result | How |
| --- | --- | --- |
| Rule parser, labelled set (61 conversations, 488 fields) | **92.6%** of fields, **0 wrong wages** (was 87.5% and 14 before this round of fixes) | `npm run eval` → [`docs/eval/parser-results.md`](docs/eval/parser-results.md) |
| Rule parser, **unseen holdout** (40 conversations written blind, never used for tuning) | **75.3%** of fields, wage correct **92.5%**, 2 wrong wages (the parser before the fixes: 70.6%, 5) | [`docs/eval/holdout-results.md`](docs/eval/holdout-results.md) |
| Weakest field on unseen data | names, 47.5%: why the on-device AI comes first and missing names only warn | same |
| Voice match (synthesised speech, 5 phrases × 3 speeds, clean and at 15 dB SNR) | 72/72 genuine attempts accepted, 0/144 impostor attempts accepted (**not human data**; field kit included) | `src/services/voice/tts-eval.test.ts`, [`FIELD_TEST_PROTOCOL.md`](docs/ux/FIELD_TEST_PROTOCOL.md) |
| Tests | 204 unit (parser, state machine, ledger, chain tampering, statements, Ask, locales) + 33 browser tests | `npm test`, `npm run test:e2e`; CI on every push |
| First-load JavaScript | **195 KB gzip** (was 327 KB): each language is its own ~10 KB file, rarely used screens load on demand | CI job summary |
| Docker | cold build ~76 s, healthy ~3 s after `up`, 84 MB image, non-root, read-only | CI job summary |

The two parser sets were written by different people (agents) at different times. The holdout labels were written without reading the parser or the first set, and the fixes in this round were made without looking at the holdout. Both numbers are reported because the first one alone flatters the parser.

## Features

| Area | What you get |
| --- | --- |
| Agreement | Hands-free listening pill with a real waveform; ends itself when the talk goes quiet; per-party language; read-back; editable terms; conflicting-amount prompt; payment day required (or "decide later"); renew / amend with a diff |
| Consent | Voice enrolment = recording consent; final *haan* matched to the enrolled voice; refusals, wrong voices and edits are logged into the sealed history; 8 s undo (doubled with "more time") |
| Hisaab | Voice or tap entries; confirmed by the party it counts against; cancel rows; chained + signed; computed balance, advances, progress and next payment day; shareable `ZBH1` statement; printable paper with dues statement |
| Home | Still to pay, paid ahead, work this week, next payment day, running agreements with progress |
| Ask | Read-only voice/text questions answered from the records |
| Verify | Paste a message, or scan a QR where the browser supports it (Android Chrome): receipt (`ZB1`) or full account (`ZBH1`), compared with what this phone holds |
| Languages | Hinglish, हिंदी, English, বাংলা, मराठी, ગુજરાતી, ਪੰਜਾਬੀ, தமிழ், తెలుగు, ಕನ್ನಡ, മലയാളം, ଓଡ଼ିଆ, اردو, অসমীয়া; "show English too"; natural Indian voices (Sarvam) on the hosted app, never an American voice for Indian text |
| Phone | Installable web app that opens offline; Android + iOS apps with native speech and on-device AI plugins; app lock (PIN); hide amounts on shared phones; backup / restore; **What works on this phone** panel |
| Try it | Sample data in one tap (tagged SAMPLE everywhere, removed in one tap); practice runs that are never saved; every screen reachable by URL |

## Architecture

```mermaid
flowchart TB
    subgraph Device["The phone (or browser): everything below runs here"]
        UI["React screens<br/>Home · Agreement flow · Hisaab · Ask · Verify · Paper"]
        FSM["pactMachine<br/>explicit FSM + guards"]
        HEAR["Hearing<br/>native recogniser / Web Speech"]
        UNDER["Understanding chain<br/>phone AI → Chrome AI → (opt-in cloud) → rules<br/>+ grounding check"]
        VOICE["Voice signature<br/>MFCC + pitch, enrol / match"]
        SEAL["Seal<br/>SHA-256 fingerprint + ECDSA P-256"]
        LEDGER["Hisaab<br/>append-only rows, hash chain, derived numbers"]
        STORE[("localStorage: agreements, rows<br/>IndexedDB: recordings, signing key")]
        UI --> FSM --> HEAR & UNDER & VOICE
        FSM --> SEAL --> STORE
        UI --> LEDGER --> STORE
        LEDGER --> VOICE
    end
    SW["Service worker<br/>offline app shell"] -.-> UI
    TTS["/api/tts (hosted only)<br/>Sarvam natural voice: the spoken sentence only"] -.-> UI
    WA["WhatsApp / Telegram<br/>message + ZB1 / ZBH1 code"] -.-> OTHER["Other phone: Verify"]
    UI --> WA
```

There is no Zubaan backend. The Docker image is a static web server. The only optional network calls are the browser's own speech service, a cloud model *you* switch on with your own key, and the hosted natural voice, which receives only the sentence being spoken. The app says which of these apply, on Home and in the consent step.

<details>
<summary><b>Repo map</b></summary>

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
| `src/screens/`, `src/components/` | One screen per state or view; shared UI |
| `src/i18n/` | 14 languages: core copy inline, 11 lazily loaded locale files, spoken-text helpers |
| `src/platform/`, `android/`, `ios/` | Capacitor adapters and native plugins (`OnDeviceAI`, `ZubaanSpeech`) |
| `api/tts.ts` | Vercel function for natural Indian voices (key stays on the server) |
| `e2e/` | Playwright: fake microphone + scripted recogniser, on-device AI mock, accessibility (axe) |
| `docs/eval/`, `docs/ux/`, `docs/pitch/` | Accuracy reports, UX research and validation, pitch deck |

</details>

## Docker

```bash
docker compose up --build --wait     # returns when the health check passes
curl localhost:3000/healthz          # ok
curl localhost:3000/version.json     # {"app":"zubaan","sha":"<commit>","built":"…"}
```

| | |
| --- | --- |
| **Build** | `node:24-alpine`. The dependency layer is cached until `package*.json` change, the npm download cache survives rebuilds, and a flaky network gets three tries. The build copies only what it reads (`.dockerignore` keeps docs, native apps and tests out of the context). |
| **Assets** | Pre-gzipped at build time and served with `gzip_static`; hashed files cached for a year (`immutable`), everything else revalidated; missing assets are real 404s, not the app shell. |
| **Runtime** | `nginx-unprivileged` as uid 101; `read_only: true` with tmpfs for nginx's scratch dirs; all Linux capabilities dropped; `no-new-privileges`. |
| **Headers** | Content-Security-Policy (scripts from this origin only), `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, COOP, a Permissions-Policy that allows the microphone and nothing else sensitive. |
| **Health** | `HEALTHCHECK` in the image and in compose (`start_interval: 1s`), so `docker compose up --wait` returns as soon as it is ready. |
| **Provenance** | OCI labels and `GIT_SHA` → `/version.json`, so you can check a running server matches the repo. |

CI builds the image cold with no `.env`, starts it with `--wait`, smoke-tests it (health, deep links, `/version.json` commit, CSP present, uid 101, the test seam absent from the bundle), writes build time, start time and image size to the job summary, then runs the browser suite against a test build.

<details>
<summary><b>Optional settings</b> (all in <code>.env.example</code>; none are needed)</summary>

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

CI builds both on every push (an unsigned iOS simulator build on a macOS runner) and uploads them as artifacts.

## What it does not do

- **It is not a registered legal contract.** It is a record in both parties' own voices, made to be shown as evidence to a labour office, union or Lok Adalat, and the paper says so.
- **A model never decides a number.** Model output is cross-checked against the transcript; the hisaab and Ask only ever show numbers computed from confirmed rows.
- **It does not prove who owns a phone.** A signature names the phone, not the person. The app says this on every receipt.
- **Voice matching is not yet calibrated on real people.** The thresholds were checked on synthesised voices only. The field-test screen (Settings → Advanced) and `scripts/voice-calibration.mjs` exist to calibrate them with 20+ real pairs.
- **The 11 non-core translations are machine translations** and need native-speaker review.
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

<sub>The animated images on this page respect your system's reduced-motion setting.</sub>
