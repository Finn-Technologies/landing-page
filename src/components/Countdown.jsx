import { useEffect, useRef, useState } from 'react'
import { useFinnOSCountdown } from '../hooks/useFinnOSCountdown'

const PROXIMITY_RADIUS = 96

function RollingDigit({ char, setRef }) {
  const [state, setState] = useState({ current: char, prev: char, key: 0 })

  if (char !== state.current) {
    setState((prev) => ({
      current: char,
      prev: prev.current,
      key: prev.key + 1,
    }))
  }

  const isAnimating = state.key > 0

  return (
    <span ref={setRef} className="countdown-digit">
      <span
        key={state.key}
        className={`countdown-roller${isAnimating ? ' countdown-roller--rolling' : ''}`}
      >
        <span className="countdown-roller__cell">{state.current}</span>
        <span className="countdown-roller__cell countdown-roller__cell--prev" aria-hidden="true">
          {state.prev}
        </span>
      </span>
    </span>
  )
}

export default function CountdownDisplay({ compact = false }) {
  const { hours, minutes, seconds, isLive } = useFinnOSCountdown()
  const formatted = `${hours}:${minutes}:${seconds}`
  const clockRef = useRef(null)
  const charRefs = useRef([])
  const charCount = formatted.length

  useEffect(() => {
    if (compact) return undefined
    const clock = clockRef.current
    if (!clock) return undefined

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return undefined

    // Cache geometry outside rAF to prevent layout thrashing
    let clockBounds = { left: 0, right: 0, top: 0, bottom: 0 }
    let centers = []

    const measure = () => {
      const rect = clock.getBoundingClientRect()
      clockBounds = {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      }
      centers = charRefs.current.map((el) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return {
          x: r.left + r.width * 0.5,
          y: r.top + r.height * 0.5,
        }
      })
    }

    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure, { passive: true })
    window.addEventListener('scroll', measure, { passive: true })

    const pointer = { x: 0, y: 0, active: false }
    const influences = new Float32Array(12)
    let rafId = 0
    let running = false

    const twoSigmaSq = 2 * PROXIMITY_RADIUS * PROXIMITY_RADIUS

    const step = () => {
      let maxDelta = 0
      const nodes = charRefs.current

      for (let i = 0; i < nodes.length; i += 1) {
        const el = nodes[i]
        const center = centers[i]
        if (!el || !center) continue

        let target = 0
        if (pointer.active) {
          const dx = pointer.x - center.x
          const dy = (pointer.y - center.y) * 1.1
          const distSq = dx * dx + dy * dy
          target = Math.exp(-distSq / twoSigmaSq)
          if (target < 0.008) target = 0
        }

        const prev = influences[i]
        const next = prev + (target - prev) * 0.22
        influences[i] = next

        const delta = Math.abs(target - next)
        if (delta > maxDelta) maxDelta = delta

        // Continuous variable-font interpolation: Regular (400) -> Thin (100)
        const weight = 400 - next * 300
        el.style.fontVariationSettings = `'wght' ${weight.toFixed(1)}, 'wdth' 100`
        el.style.setProperty('--proximity', next.toFixed(3))
      }

      if (pointer.active || maxDelta > 0.002) {
        rafId = window.requestAnimationFrame(step)
      } else {
        running = false
      }
    }

    const startLoop = () => {
      if (!running) {
        running = true
        rafId = window.requestAnimationFrame(step)
      }
    }

    const handlePointerMove = (event) => {
      const margin = PROXIMITY_RADIUS * 2.2
      const insideHalo =
        event.clientX >= clockBounds.left - margin &&
        event.clientX <= clockBounds.right + margin &&
        event.clientY >= clockBounds.top - margin &&
        event.clientY <= clockBounds.bottom + margin

      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = insideHalo
      if (insideHalo || running) {
        startLoop()
      }
    }

    const handlePointerLeave = () => {
      pointer.active = false
      startLoop()
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('pointerleave', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('pointerleave', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
    }
  }, [compact, charCount])

  if (compact) {
    return (
      <span className="countdown-inline" aria-label={`FinnOS releases in ${hours} hours, ${minutes} minutes, ${seconds} seconds`}>
        {isLive ? '00:00:00' : formatted}
      </span>
    )
  }

  const chars = formatted.split('')

  return (
    <time
      ref={clockRef}
      className="countdown-clock"
      dateTime={`PT${hours}H${minutes}M${seconds}S`}
      aria-live="off"
      aria-label={isLive
        ? 'FinnOS release countdown complete'
        : `FinnOS releases in ${Number(hours)} hours, ${Number(minutes)} minutes, and ${Number(seconds)} seconds`}
    >
      {chars.map((char, index) => {
        if (char === ':') {
          return (
            <span
              key={index}
              ref={(node) => {
                charRefs.current[index] = node
              }}
              className="countdown-colon"
              aria-hidden="true"
            >
              :
            </span>
          )
        }

        return (
          <RollingDigit
            key={index}
            char={char}
            setRef={(node) => {
              charRefs.current[index] = node
            }}
          />
        )
      })}
    </time>
  )
}
