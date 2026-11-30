import { useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Txt } from '../components/ui'
import { sha256Hex } from '../services/certificate/seal'

/** Shared-phone lock: agreements stay hidden until the PIN is entered. */
export function LockScreen({ pinHash, onUnlock }: { pinHash: string; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if ((await sha256Hex(`zubaan-pin:${pin}`)) === pinHash) onUnlock()
        else {
          setWrong(true)
          setPin('')
        }
      }}
    >
      <ScreenHeading>
        <Txt k="lockTitle" />
      </ScreenHeading>
      <label htmlFor="unlock-pin" className="text-lg font-medium">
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
        className="min-h-14 rounded-2xl border-[1.5px] border-transparent bg-slate-800 focus:border-slate-50 focus:outline-none px-4 text-2xl"
      />
      {wrong && (
        <p id="pin-error" role="alert" className="text-lg">
          <Txt k="wrongPin" />
        </p>
      )}
      <Button size="lg" block type="submit" disabled={pin.length !== 4}>
        <Txt k="unlock" />
      </Button>
    </form>
  )
}
