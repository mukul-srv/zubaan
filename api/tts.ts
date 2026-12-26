/**
 * Natural Indian text-to-speech for Zubaan, as a Vercel Function (keys stay server-side).
 *
 *   GET  /api/tts            -> { ok, languages }  (which BCP-47 languages this deployment can speak)
 *   POST /api/tts {text, lang, pace?} -> audio/mpeg
 *
 * Providers, chosen per language:
 *   - Sarvam AI Bulbul (SARVAM_API_KEY): natural Indian voices for hi, bn, ta, te, kn, ml, mr, gu, pa, od, en-IN.
 *   - Azure neural TTS (AZURE_SPEECH_KEY + AZURE_SPEECH_REGION, optional): fills Urdu and Assamese, and any
 *     language Sarvam lacks.
 * Optional: SARVAM_SPEAKER (default "kavya"), SARVAM_MODEL (default "bulbul:v3"), ZUBAAN_ALLOWED_ORIGINS
 * (comma-separated, added to the built-in list).
 */

const SARVAM_LANGS = ['hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'gu-IN', 'pa-IN', 'or-IN', 'en-IN']
/** Azure neural voices for Indian locales (female, calm). Override with AZURE_VOICE_<LANG>, e.g. AZURE_VOICE_UR_IN. */
const AZURE_VOICES: Record<string, string> = {
  'hi-IN': 'hi-IN-SwaraNeural',
  'en-IN': 'en-IN-NeerjaNeural',
  'bn-IN': 'bn-IN-TanishaaNeural',
  'ta-IN': 'ta-IN-PallaviNeural',
  'te-IN': 'te-IN-ShrutiNeural',
  'kn-IN': 'kn-IN-SapnaNeural',
  'ml-IN': 'ml-IN-SobhanaNeural',
  'mr-IN': 'mr-IN-AarohiNeural',
  'gu-IN': 'gu-IN-DhwaniNeural',
  'pa-IN': 'pa-IN-VaaniNeural',
  'or-IN': 'or-IN-SubhasiniNeural',
  'ur-IN': 'ur-IN-GulNeural',
  'as-IN': 'as-IN-YashicaNeural',
}
const MAX_CHARS = 1200
const PER_MINUTE = 40

const env = (k: string) => (typeof process !== 'undefined' ? process.env[k]?.trim() : undefined) || undefined

function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null
  const extra = (env('ZUBAAN_ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const ok =
    extra.includes(origin) ||
    origin === 'https://zubaan.mukulsrv.dev' ||
    /^https:\/\/zubaan[\w-]*\.vercel\.app$/.test(origin) ||
    origin === 'capacitor://localhost' ||
    origin === 'https://localhost' ||
    origin === 'http://localhost' ||
    /^http:\/\/localhost:\d+$/.test(origin)
  return ok ? origin : null
}

function cors(origin: string | null): Record<string, string> {
  const allowed = allowedOrigin(origin)
  return allowed
    ? { 'Access-Control-Allow-Origin': allowed, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
    : {}
}

function languages(): string[] {
  const out = new Set<string>()
  if (env('SARVAM_API_KEY')) SARVAM_LANGS.forEach((l) => out.add(l))
  if (env('AZURE_SPEECH_KEY') && env('AZURE_SPEECH_REGION')) Object.keys(AZURE_VOICES).forEach((l) => out.add(l))
  return [...out]
}

// Best-effort per-instance limiter (serverless instances are short-lived; this only blunts bursts).
const hits = new Map<string, number[]>()
function limited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > PER_MINUTE
}

async function sarvam(text: string, lang: string, pace: number): Promise<ArrayBuffer> {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-subscription-key': env('SARVAM_API_KEY')! },
    body: JSON.stringify({
      text,
      // Sarvam uses "od-IN" for Odia.
      language_code: lang === 'or-IN' ? 'od-IN' : lang,
      model: env('SARVAM_MODEL') ?? 'bulbul:v3',
      speaker: env('SARVAM_SPEAKER') ?? 'kavya',
      pace,
      output_audio_codec: 'mp3',
      speech_sample_rate: 24000,
      enable_preprocessing: true,
    }),
  })
  if (!res.ok) throw new Error(`sarvam ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const json = (await res.json()) as { audios?: string[] }
  const b64 = json.audios?.[0]
  if (!b64) throw new Error('sarvam: no audio')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!)
}

async function azure(text: string, lang: string, pace: number): Promise<ArrayBuffer> {
  const voice = env(`AZURE_VOICE_${lang.replace('-', '_').toUpperCase()}`) ?? AZURE_VOICES[lang]
  const rate = `${Math.round((pace - 1) * 100)}%`
  const ssml = `<speak version="1.0" xml:lang="${lang}"><voice name="${voice}"><prosody rate="${rate}">${escapeXml(text)}</prosody></voice></speak>`
  const res = await fetch(`https://${env('AZURE_SPEECH_REGION')}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': env('AZURE_SPEECH_KEY')!,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'zubaan-tts',
    },
    body: ssml,
  })
  if (!res.ok) throw new Error(`azure ${res.status}`)
  return res.arrayBuffer()
}

export function OPTIONS(request: Request): Response {
  return new Response(null, { status: 204, headers: cors(request.headers.get('origin')) })
}

export function GET(request: Request): Response {
  const langs = languages()
  return Response.json({ ok: langs.length > 0, languages: langs }, { headers: { ...cors(request.headers.get('origin')), 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  const headers = cors(origin)
  // Browsers always send Origin on cross-site and same-site POSTs; refuse anything else to keep the key from being used as a free TTS API.
  if (!allowedOrigin(origin)) return Response.json({ error: 'origin not allowed' }, { status: 403 })
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (limited(ip)) return Response.json({ error: 'too many requests' }, { status: 429, headers })

  let body: { text?: unknown; lang?: unknown; pace?: unknown }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'bad json' }, { status: 400, headers })
  }
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  const lang = typeof body.lang === 'string' ? body.lang : ''
  const pace = typeof body.pace === 'number' && Number.isFinite(body.pace) ? Math.min(1.5, Math.max(0.6, body.pace)) : 0.95
  if (!text || text.length > MAX_CHARS) return Response.json({ error: 'text required (max 1200 chars)' }, { status: 400, headers })
  if (!languages().includes(lang)) return Response.json({ error: 'language not available' }, { status: 404, headers })

  try {
    const useSarvam = env('SARVAM_API_KEY') && SARVAM_LANGS.includes(lang)
    const audio = useSarvam ? await sarvam(text, lang, pace) : await azure(text, lang, pace)
    return new Response(audio, { headers: { ...headers, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=86400' } })
  } catch (error) {
    console.error('tts failed', error)
    return Response.json({ error: 'voice service failed' }, { status: 502, headers })
  }
}
