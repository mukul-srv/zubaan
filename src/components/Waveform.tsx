import { useEffect, useRef } from 'react'

interface WaveformProps {
  /** Returns the current loudness in [0, 1]; null when no real audio level is available. */
  readLevel: (() => number) | null
  active: boolean
  bars?: number
  className?: string
  /** A single flat colour (small inline meter) instead of the layered lavender cluster. */
  color?: string
}

const SAMPLE_MS = 55
const LAYERS = ['#d9d8ee', '#bdbce2', '#9a98cf']

/**
 * Rolling loudness history of the actual microphone signal (newest on the right).
 * Without a level source it draws flat dots instead of inventing motion.
 */
export function Waveform({ readLevel, active, bars = 32, className = 'h-28 w-full', color }: WaveformProps) {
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
    const solid = color !== undefined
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
      const pitch = width / bars
      const barWidth = Math.max(2, pitch * 0.5)
      const live = !!readRef.current
      // Three stacked shades per bar, tallest and palest at the back. The envelope makes the middle
      // bars the longest, so loud speech swells into a rounded cluster. Heights come only from the
      // real level history; with no level source the bars stay as resting dots.
      const layers: [number, number, string][] = solid
        ? [[1, 0, color]]
        : [
            [1, 0, LAYERS[0]],
            [0.62, 0.1, LAYERS[1]],
            [0.3, 0.16, LAYERS[2]],
          ]
      for (const [scale, drop, fill] of layers) {
        ctx.fillStyle = fill
        for (let i = 0; i < bars; i++) {
          const x = bars === 1 ? 0.5 : i / (bars - 1)
          const envelope = solid ? 1 : 0.28 + 0.72 * Math.sin(Math.PI * x) ** 1.4
          const level = live ? history[i] : 0
          const h = Math.max(barWidth, (0.08 + 0.92 * level) * envelope * height * scale)
          const lean = solid ? 0 : (x - 0.5) * height * drop
          ctx.beginPath()
          ctx.roundRect(i * pitch + (pitch - barWidth) / 2, (height - h) / 2 + lean, barWidth, h, barWidth / 2)
          ctx.fill()
        }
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
