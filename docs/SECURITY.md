# Security, chain of custody and ethics

Zubaan makes records that one person may later use *against* the other: a worker who was not paid, an employer accused of not paying. A record like that is only worth something if (a) neither side could make it alone, (b) nobody could change it later without it showing, and (c) its history can be followed from the moment it was made to the moment it is shown to an officer. This page explains how each is done, what is **not** protected, and the ethical rules behind those choices.

## 1. Who we protect against

| Threat | Example | What stops it |
|---|---|---|
| One person consents for both | The thekedaar says "haan" twice | Two voice enrolments that must sound different; each final *haan* must match its own enrolment and not the other one (`src/services/voice/signature.ts`) |
| Terms edited after sealing | ₹800/day becomes ₹600/day | SHA-256 fingerprint over terms, consent, audio digest and history (`seal.ts`); a receipt code with changed terms fails the check |
| Receipt re-made with new terms and a new hash | A forger recomputes the fingerprint | ECDSA P-256 signature by the sealing phone's non-extractable key; a re-signed fake shows a different phone id |
| Account rows added, changed or dropped | A ₹500 payment that never happened | Each hisaab row is hash-linked to the one before it and to the fingerprint, signed, and confirmed in the voice of the party it counts against (`ledger/chain.ts`) |
| Recordings swapped | Another clip played as "his yes" | The clip's SHA-256 is sealed into the agreement or row; the evidence pack re-hashes every file and reports `match` / `mismatch` |
| Phone clock moved back to backdate a row | A payment dated before a dispute | Rows and custody events must move forward in time; any step back is flagged on the paper and in the pack |
| A messaged copy has an edited amount | "₹8,000" changed to "₹6,000" in the WhatsApp text | Verify compares every amount in the readable text with the signed code and names each one that differs |
| Proof destroyed by deleting it | The phone holder deletes the agreement | The other person gets their own copy at sealing (receipt code, statement, evidence pack). Deleting before a copy was sent shows a warning. A deletion marker with the fingerprint remains on the phone. |
| A curious person picks up the phone | Looks at wages | PIN lock on every screen, with a growing wait after 5 wrong tries; an option to hide amounts |

## 2. Chain of custody

In evidence practice, *chain of custody* means a record of who held a piece of evidence, when, and what was done with it. Zubaan keeps one per agreement (`src/services/custody/custody.ts`):

- **Events recorded:** sealed, receipt sent (WhatsApp / Telegram / share sheet), account statement sent, paper printed or saved as PDF, evidence pack made (with the SHA-256 of its checksum list), included in a backup, restored from a backup.
- **Events only, never content:** no names, amounts, phone numbers or message text are stored in the trail.
- **Tamper-evident:** the trail is append-only. Entry 1 links to the agreement fingerprint, each later entry to the one before, and each entry is signed by the phone's key. Changing, dropping or reordering an entry breaks the check, and the paper shows "the trail breaks at event *n*".
- **Shown where it is used:** on the printable paper ("Chain of custody"), and as `custody.json` in the evidence pack.

## 3. Evidence pack (ZIP)

Paper → **Evidence pack (ZIP)** makes one file that a worker can send straight to a union, lawyer or labour officer on WhatsApp, or download (`src/services/evidence/`):

```
README.txt             what each file is and how to check it
receipt.json           the sealed agreement + its ZB1 code
receipt-code.txt       paste into Zubaan > Check to verify
hisaab.json            every account row (hash-linked, signed)
custody.json           the chain of custody
audio/                 consent-to-record clips, each "haan", the conversation (if kept), account confirmations
CHECKS.txt             what Zubaan verified when the pack was made (terms, signature, chain, trail, every clip)
SECTION-63-HASHES.txt  hash values for the certificate under Section 63(4), Bharatiya Sakshya Adhiniyam, 2023
SHA256SUMS             checksum of every file above
```

- Files are **stored, not compressed** (a tiny dependency-free ZIP writer, `zip.ts`). Every file is byte-identical to what was hashed, so `sha256sum -c SHA256SUMS` re-checks the whole folder with standard tools. Zubaan is not needed.
- **Section 63(4) BSA** requires a certificate stating the record's hash value. The Supreme Court upheld this in *Pune Bar Association v. Union of India*, and SHA-256 is an accepted algorithm. `SECTION-63-HASHES.txt` lists those values with blanks for the producer's name and signature. It helps with filling in Part A. It is **not** the certificate, and Part B needs an expert.
- Making a pack is itself recorded in the custody trail, with the hash of its `SHA256SUMS`. A pack handed over later can be matched to the moment it was made.

### Checking a pack (for an officer, lawyer or union)

Check → **Check an evidence pack (ZIP)** opens a pack on any phone or computer with Zubaan. Nothing is uploaded. It reports, line by line:
- every file against `SHA256SUMS`, naming any file that was changed, removed or added
- the signed receipt code against its fingerprint and phone seal, and that `receipt.json` is the same agreement
- the account chain and the custody trail, re-walked from that fingerprint, with any clock moved back
- every recording against the digest sealed when it was made

Someone who edits a file *and* rewrites `SHA256SUMS` to match still fails: the receipt, account rows and custody entries are signed and chained, and each recording's digest is sealed inside them (`checkPack.ts`, tested in `evidence.test.ts`).

## 4. Ethical rules

1. **No consent, no record.** Recording starts only after both people have heard, in their own language, what will be recorded, where it stays and that "nahi" stops it, and have then said yes in their own voice. "Nahi" at that step stops it and deletes the clips made so far; before sealing, either person can discard the whole session, and an 8-second undo follows the last *haan*.
2. **Consent is never a condition of the job.** The app never suggests a worker must agree. Recording the haggling is optional: people can say the agreed terms once instead (data minimisation).
3. **The worker gets the same proof.** The app pushes for sending the copy straight after sealing. The evidence pack can go to the worker's own phone. Deleting before a copy was sent comes with a warning.
4. **Records hold facts both people confirmed, nothing more.** A model never sets a number. Every figure in the hisaab and in Ask is computed from rows each party confirmed by voice.
5. **Data stays with the people it is about.** There is no Zubaan server. Agreements, recordings and voice signatures stay on the phone. The voice signature is a short list of numbers, not a recording, and is never shared or backed up. Optional cloud features (natural voice, cloud model) are off by default and say what they send.
6. **Say what it can't do.** The receipt and the paper state that a signature names a phone, not a person, and that this is not a registered contract.

## 5. Not protected (stated honestly)

- **The phone holder's clock.** Zubaan flags a clock moved *back* between entries. It cannot detect a clock set wrong from the start. The strongest outside timestamp is the other person's copy: the WhatsApp message, and their own phone's record of when they checked it.
- **Data at rest is not encrypted.** The PIN hides the screens. Someone with the unlocked phone and developer tools could read local storage. Encrypting with a 4-digit PIN would give false comfort, since it can be brute-forced offline in seconds.
- **A signature names a phone, not its owner**, and the holder could seal a second, different agreement. Two different receipts with the same id, both signed by that phone, are themselves evidence.
- **Voice matching is not calibrated on real people yet.** The thresholds were tested on synthetic voices only (see `docs/ux/FIELD_TEST_PROTOCOL.md`).
- **Browser speech-to-text** in Chrome or Safari may send audio to Google or Apple. The native apps prefer on-device recognition.

Report a security problem by opening a private advisory on the repository.
