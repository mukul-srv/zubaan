import { useEffect, useRef } from 'react'

interface WaveformProps {
  analyser: AnalyserNode | null
  active: boolean
  synthetic?: boolean
  bars?: number
  className?: string
}

/** Live frequency bars from an AnalyserNode, or a gentle synthetic animation in demo mode. */
export function Waveform({ analyser, active, synthetic = false, bars = 40, className = 'h-28 w-full' }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const data = new Uint8Array(analyser?.frequencyBinCount ?? 128)
    let frame = 0
    let raf = 0

    const resize = () => {
      const ratio = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * ratio
      canvas.height = canvas.clientHeight * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = () => {
      frame++
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      ctx.clearRect(0, 0, width, height)
      if (analyser && active) analyser.getByteFrequencyData(data)
      const gap = 4
      const barWidth = (width - gap * (bars - 1)) / bars
      if (barWidth <= 0) {
        raf = requestAnimationFrame(draw)
        return
      }
      for (let i = 0; i < bars; i++) {
        let value: number
        if (!active) value = 0.06
        else if (synthetic || !analyser) {
          value = 0.2 + 0.5 * Math.abs(Math.sin(frame / 9 + i * 0.55) * Math.cos(frame / 23 + i * 0.21))
        } else {
          const bin = Math.floor((i / bars) * data.length * 0.7)
          value = Math.max(0.05, data[bin] / 255)
        }
        const h = Math.max(4, value * height)
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#f59e0b'
        ctx.beginPath()
        ctx.roundRect(i * (barWidth + gap), (height - h) / 2, barWidth, h, barWidth / 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [analyser, active, synthetic, bars])

  return <canvas ref={canvasRef} className={className} aria-hidden />
}
