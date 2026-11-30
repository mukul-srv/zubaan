import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Txt } from '../components/ui'
import { sha256Hex } from '../services/certificate/seal'

/** Shared-phone lock: agreements stay hidden until the PIN is entered. */
const ATTEMPTS_KEY = 'zubaan.pinAttempts.v1'

function readAttempts(): { fails: number; until: number } {
  try {
    const v = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) ?? 'null') as { fails?: number; until?: number } | null
    return { fails: v?.fails ?? 0, until: v?.until ?? 0 }
  } catch {
    return { fails: 0, until: 0 }
  }
}

/** After 5 wrong PINs, wait 30 s; every further miss doubles the wait (stops quick guessing of a 4-digit PIN). */
export function nextLockout(fails: number): number {
  return fails < 5 ? 0 : 30_000 * 2 ** Math.min(fails - 5, 6)
}

export function LockScreen({ pinHash, onUnlock }: { pinHash: string; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  const [attempts, setAttempts] = useState(readAttempts)
  const [now, setNow] = useState(() => Date.now())
  const waitSeconds = Math.max(0, Math.ceil((attempts.until - now) / 1000))
  useEffect(() => {
    if (waitSeconds <= 0) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [waitSeconds])
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (waitSeconds > 0) return
        if ((await sha256Hex(`zubaan-pin:${pin}`)) === pinHash) {
          localStorage.removeItem(ATTEMPTS_KEY)
          onUnlock()
        } else {
          const fails = attempts.fails + 1
          const next = { fails, until: Date.now() + nextLockout(fails) }
          localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(next))
          setAttempts(next)
          setNow(Date.now())
          setWrong(true)
          setPin('')
        }
      }}
    >
      <ScreenHeading>
        <Txt k="lockTitle" />
      </ScreenHeading>
      <label htmlFor="unlock-pin" className="text-lg font-semibold">
        <Txt k="pinLabel" />
      </label>
      <input
        id="unlock-pin"
        type="password"
        inputMode="numeric"
        maxLength={4}
        autoComplete="current-password"
        value={pin}
        aria-invalid={wrong}
        aria-describedby={wrong ? 'pin-error' : undefined}
        onChange={(e) => {
          setPin(e.target.value.replace(/\D/g, ''))
          setWrong(false)
        }}
        className="min-h-14 rounded-md border-[3px] border-amber-400 bg-slate-950 px-4 text-2xl"
      />
      {wrong && (
        <p id="pin-error" role="alert" className="text-lg">
          <Txt k="wrongPin" />
        </p>
      )}
      {waitSeconds > 0 && (
        <p role="status" className="text-lg font-bold">
          <Txt k="pinWait" vars={{ n: waitSeconds }} />
        </p>
      )}
      <Button size="lg" block type="submit" disabled={pin.length !== 4 || waitSeconds > 0}>
        <Txt k="unlock" />
      </Button>
    </form>
  )
}
