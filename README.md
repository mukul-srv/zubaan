# Zubaan — *Zubaan hi Samjhauta* (Your word is the agreement)

Zubaan is an ambient verbal-agreement recorder for India's informal labour economy. A worker and an employer talk
naturally in Hinglish, Hindi or English; Zubaan listens, extracts the terms (trade, wage, duration, perks, settlement day),
reads them back aloud, collects **dual consent**, and seals a timestamped, tamper-evident audio-certificate that can be
downloaded or shared on WhatsApp.

It runs entirely in the browser — no backend, no account, no API key required.

## Quick start

### Docker (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000**. The app starts without any `.env` file or secret keys.

### Local development

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # parser + state-machine unit tests
npm run build      # type-check and production build
```

> Microphone and speech recognition need a secure context: `http://localhost` or HTTPS.
> Speech-to-text works best in Chrome/Edge (desktop & Android) and Safari (iOS/macOS).
> If the microphone is blocked or unavailable, Zubaan automatically switches to **Demo Preset Mode**.

## How Zubaan understands a conversation

Zubaan separates **hearing** (voice → text) from **understanding** (text → deal). Both run on the user's own device first.

| Step | iPhone | Android | Browser |
| --- | --- | --- | --- |
| Hearing | Apple on-device speech recognizer (Siri dictation engine) | Google on-device speech recognizer (Assistant / Gboard engine) | Web Speech API |
| Understanding | **Apple Foundation Models** (Apple Intelligence, iOS 26+) | **Gemini Nano** via ML Kit GenAI Prompt API / AICore | **Chrome built-in AI** (Gemini Nano, desktop) |

`src/services/understanding/` tries each engine in order — phone AI → desktop Chrome AI → cloud (only if a Groq/OpenAI key is set)
→ deterministic rules — and the first available one reads the whole conversation. It returns the contract fields plus a
**summary**, **conditional terms** (e.g. "first week 700, then 800") and **points to confirm**, which are also read aloud
before consent. Every answer passes the grounding check (`validate.ts`): amounts, dates and names that were never spoken
are discarded, so no model can invent terms. When no model is available the draft is clearly marked **Basic extraction**
and people are asked to check every term.

On-device models need recent hardware (Apple Intelligence iPhones; Gemini Nano on recent flagships), and their Hindi
support is limited, so the model receives a romanized copy of Devanagari transcripts. The engine interface is built so
cloud Indic speech/understanding models (e.g. Sarvam, AI4Bharat IndicConformer) can be added as another engine.

### Hands-free listening pill

One tap starts a session; a floating, Wispr-Flow-style pill (timer, live waveform, last words, Done/Cancel) stays on
screen. When the conversation goes quiet for ~12 s a short countdown appears ("Baat khatam?") and the session wraps up
by itself unless someone taps **Aur sunein** (keep listening). On Android a microphone foreground service (with its
required notification) keeps listening while the screen is off; on iOS the `audio` background mode does the same; in
browsers a screen wake lock prevents sleep.

## Voices (natural Indian speech)

Zubaan speaks prompts and reads the agreement back. Device voices are often American English, which mispronounces Indian words, so:

- **Natural voice (default when available).** The hosted app's `/api/tts` function (`api/tts.ts`, a Vercel Function) uses Sarvam AI Bulbul for Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia and Indian English. It can optionally use Azure neural voices for Urdu and Assamese. The key stays on the server. Only the sentence being spoken is sent, never recordings. People can turn it off in Settings.
- **Hinglish pronunciation.** Romanised Hinglish ("Toh baat pakki hui") is converted to Devanagari before speaking (`src/i18n/spoken.ts`) and read by a Hindi voice. English words and names stay as they are.
- **Device fallback.** Offline, on self-hosted Docker without the function, or with the setting off, the best installed voice for that Indian locale is used: natural, neural or network voices first. An American voice is never used for Indian text.

**Vercel setup:** add `SARVAM_API_KEY` (and optionally `SARVAM_SPEAKER`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`) under Project → Settings → Environment Variables, then redeploy. `GET /api/tts` reports which languages are live.

## Mobile apps (Android & iOS)

The same codebase ships as native apps through [Capacitor](https://capacitorjs.com). Inside the apps, the browser speech
APIs (missing from Android's WebView) are replaced by native modules through small adapters in `src/platform/native.ts`:

| Capability | Browser | Native app |
| --- | --- | --- |
| Speech-to-text | Web Speech API | Android `SpeechRecognizer` / iOS `SFSpeechRecognizer` |
| Understanding | Chrome built-in AI (desktop) | Gemini Nano (ML Kit GenAI) / Apple Foundation Models — `OnDeviceAI` plugin |
| Background listening | Screen wake lock | Microphone foreground service / `audio` background mode |
| Read-back voice | `speechSynthesis` | Native text-to-speech |
| Receipt PNG | File download | Saved to cache and opened in the share sheet |
| WhatsApp | `api.whatsapp.com` link | Opens the WhatsApp app (falls back to the share sheet) |

Native recognisers need the microphone exclusively, so the apps store the transcript but not a separate audio file;
the playback button reads the transcript aloud instead.

```bash
npm run android:apk      # builds android/app/build/outputs/apk/debug/app-debug.apk (JDK 21 + Android SDK)
npm run android:open     # open in Android Studio
npm run ios:open         # open in Xcode (macOS)
```

**No Mac?** CI builds the iOS app on a GitHub-hosted macOS runner on every push (unsigned simulator build). Installing on
a physical iPhone or TestFlight requires an Apple Developer account and signing certificates stored as repository secrets.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

1. **Quality** — type-check, lint, unit tests (parser + state machine), production build.
2. **Docker + E2E** — builds the image with `docker compose` (no `.env`, no keys), checks port 3000, then runs the
   Playwright suite against the container on an emulated Pixel 7: all demo pipelines, Hindi flow, consent reset on edit,
   mic-unavailable fallback, 10-second silence prompt, and a live-microphone run with a scripted speech recogniser.
3. **Android** — debug APK, uploaded as a workflow artifact.
4. **iOS** — unsigned simulator build on macOS, uploaded as a workflow artifact.

Run the browser tests locally with `npx playwright install chromium && npm run test:e2e`.

## How it works

Zubaan is driven by an explicit finite-state machine (`src/machine/pactMachine.ts`) with a transition table and guards:

| State | What happens |
| --- | --- |
| `IDLE` | Big mic button, language toggle (Hinglish / हिंदी / English), demo scenarios (3-Day Painting, Monthly Cook, Carpentry Fitting), past agreements |
| `LISTENING` | Live frequency visualiser (Web Audio `AnalyserNode`), timer, streaming transcript (Web Speech API), recording via `MediaRecorder`; after 10 s of silence it pauses and says *"Koi aawaz nahi suni gayi. Dobara bolein."* |
| `PARSING` | Entity extraction into the contract schema — offline heuristic parser by default, optional Groq / OpenAI |
| `REVIEW_AND_READBACK` | Spoken summary (*"Toh baat pakki hui: …  Dono sehmat hain?"*), editable **Kaccha Chittha** (draft pact) with missing terms flagged in amber as *Aapasi sehmati baaki*, dual consent by tap or by voice (*Haan / Yes / Theek hai*) |
| `CONFIRMED` | Sealed certificate with pact ID (`#ZBN-2026-XXXX`), SHA-256 fingerprint, download as PNG, WhatsApp share, playback of the recorded conversation |

### Contract schema

```ts
interface PactContract {
  worker_name: string | null
  employer_name: string | null
  trade: string
  rate_amount: number
  rate_unit: 'per_day' | 'per_month' | 'fixed_job'
  duration: string
  perks: string[]
  settlement_day: string
  raw_transcript: string
}
```

### Guardrails

- **Never hallucinate.** The parser returns `null` for anything not spoken. LLM output is cross-checked against the
  transcript: amounts, dates and names that do not appear in the speech are discarded (`src/services/parser/validate.ts`).
- **Consent is locked** until trade, wage, rate basis and duration are filled in. Editing any term after consent
  resets both consents.
- **Negotiation aware.** The final agreed amount wins over earlier offers; advances are not mistaken for wages;
  negated perks (*"khana nahi milega"*) are ignored.
- **Tamper evidence.** The fingerprint covers the pact ID, contract, timestamps, consent records and the SHA-256 of the
  audio recording. The confirmed screen re-verifies it every time a pact is opened.
- **Mic denied / unsupported** → inline alert and automatic Demo Preset Mode.

### Offline parser

`src/services/parser/heuristic.ts` handles romanized Hinglish, Devanagari (Chrome's `hi-IN` recogniser output) and
English. Devanagari is transliterated and spelling variants are folded (*kaam/kam*, *hazaar/hajar*, *chhutti/chhuti*),
so one dictionary covers all three. It understands spoken numbers such as *saadhe paanch hazaar* (5,500) and
*dedh hazaar* (1,500).

## Optional: live AI extraction

Open **Settings** in the app, choose Groq (Llama 3.3 70B) or OpenAI (GPT-4o mini) and paste a key. The key is stored
only in that browser and sent directly to the provider. Without a key the app shows "Key not set" and uses the offline
parser. Build-time defaults can be supplied through `.env` (see `.env.example`) — note that `VITE_*` values end up in
the public bundle, so prefer the in-app setting.

## Project structure

```
src/
  machine/        explicit FSM, guards, contract finalisation
  services/
    parser/       heuristic parser, LLM client, grounding validation
    speech/       speech-recognition engine adapter, speech synthesis
    audio/        microphone capture, analyser, recording
    certificate/  SHA-256 sealing/verification, canvas certificate
    share/        WhatsApp text, platform share adapter
    storage/      localStorage (pacts, settings), IndexedDB (recordings)
  hooks/          live capture, voice consent, settings
  screens/        one component per FSM state
  components/     draft pact card, consent panel, waveform, UI primitives
  i18n/           bilingual labels, formatting, readback text
  data/           demo transcripts in Hinglish, Hindi and English
```

## Privacy

- **Storage:** recordings, transcripts and sealed agreements are saved only on the device (localStorage + IndexedDB). There is no Zubaan server.
- **Speech-to-text:** in a browser, the Web Speech API uses the browser's own speech service (e.g. Google in Chrome, Apple in Safari), which can send audio to that company's servers. The native apps use the phone's recogniser and prefer on-device recognition. The app says which applies, on Home and in the recording-consent step.
- **Cloud AI (optional, off by default):** when a Groq/OpenAI key is set, the transcript text is sent to that provider. The app asks for confirmation before enabling it and states it in the consent step.
- **Receipts** are signed with a per-phone key (ECDSA P-256, non-extractable, in IndexedDB). A signature shows which phone made a receipt and that it was not edited afterwards. It does not show who owns the phone.

## Disclaimer

A Zubaan certificate is a digital record of a spoken agreement intended as evidence of what both parties agreed to.
It is not a registered legal contract.
