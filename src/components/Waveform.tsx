import { useEffect, useRef } from 'react'

interface WaveformProps {
  /** Returns the current loudness in [0, 1]; null when no real audio level is available. */
  readLevel: (() => number) | null
  active: boolean
  bars?: number
  className?: string
  color?: string
}

const SAMPLE_MS = 55

/**
 * Rolling loudness history of the actual microphone signal (newest on the right), Wispr-Flow style.
 * Without a level source it draws flat dots instead of inventing motion.
 */
export function Waveform({ readLevel, active, bars = 32, className = 'h-28 w-full', color = '#fbbf24' }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const readRef = useRef(readLevel)
  const activeRef = useRef(active)

  useEffect(() => {
    readRef.current = readLevel
    activeRef.current = active
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const history = new Array<number>(bars).fill(0)
    let lastSample = 0
    let raf = 0

    const resize = () => {
      const ratio = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = (time: number) => {
      if (time - lastSample >= SAMPLE_MS) {
        lastSample = time
        const read = readRef.current
        const raw = activeRef.current && read ? read() : 0
        history.push(Math.min(1, Math.pow(Math.max(0, raw), 0.6)))
        history.shift()
      }
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      ctx.clearRect(0, 0, width, height)
      const gap = Math.max(2, width / bars / 3)
      const barWidth = (width - gap * (bars - 1)) / bars
      if (barWidth > 0) {
        const minH = Math.min(barWidth, height * 0.12)
        ctx.fillStyle = color
        for (let i = 0; i < bars; i++) {
          const h = Math.max(minH, history[i] * height)
          ctx.globalAlpha = readRef.current ? 0.45 + 0.55 * (i / bars) : 0.35
          ctx.beginPath()
          ctx.roundRect(i * (barWidth + gap), (height - h) / 2, barWidth, h, barWidth / 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [bars, color])

  return <canvas ref={canvasRef} className={className} aria-hidden />
}
