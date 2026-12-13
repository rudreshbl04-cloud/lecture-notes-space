'use client'

import { useEffect, useRef } from 'react'

export function Waveform({ analyser, active = false }: { analyser: AnalyserNode | null; active?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let frame = 0
    let phase = 0
    const draw = () => {
      const bounds = canvas.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      const width = Math.max(1, Math.floor(bounds.width * ratio))
      const height = Math.max(1, Math.floor(bounds.height * ratio))
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
      context.clearRect(0, 0, width, height)
      const count = 52
      const values = new Uint8Array(analyser?.frequencyBinCount ?? count)
      analyser?.getByteFrequencyData(values)
      const gap = 3 * ratio
      const barWidth = Math.max(2 * ratio, (width - gap * (count - 1)) / count)
      for (let index = 0; index < count; index += 1) {
        const live = analyser ? (values[Math.floor(index * values.length / count)] ?? 0) / 255 : 0
        const idle = active ? Math.abs(Math.sin(phase + index * .24)) * .18 : .06
        const barHeight = Math.max(3 * ratio, (live * .7 + idle) * height)
        context.fillStyle = getComputedStyle(canvas).getPropertyValue('--wave-color').trim() || '#8B9BFF'
        context.globalAlpha = .48 + Math.min(.5, live)
        context.beginPath()
        context.roundRect(index * (barWidth + gap), (height - barHeight) / 2, barWidth, barHeight, 4 * ratio)
        context.fill()
      }
      context.globalAlpha = 1
      phase += .035
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [active, analyser])
  return <canvas ref={canvasRef} className="waveform-canvas" role="img" aria-label={active ? 'Live audio waveform' : 'Audio waveform preview'} />
}
