import { useEffect, useState } from 'react'

/**
 * FinnOS release target:
 * Friday, December 4, 2026 at 11:00:00 AM CET (+01:00).
 */
export const FINNOS_RELEASE_ISO = '2026-12-04T11:00:00+01:00'
export const FINNOS_RELEASE_MS = new Date(FINNOS_RELEASE_ISO).getTime()

// Preview helper: ?preview=live shows the post-countdown site, ?preview=countdown forces the countdown.
function previewMode() {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get('preview')
}

function computeRemaining(nowMs) {
  const preview = previewMode()
  const diff = preview === 'live' ? 0 : preview === 'countdown' ? 3600_000 : Math.max(0, FINNOS_RELEASE_MS - nowMs)
  const totalSeconds = Math.floor(diff / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return {
    diff,
    isLive: diff <= 0,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  }
}

export function useFinnOSCountdown() {
  const [remaining, setRemaining] = useState(() => computeRemaining(Date.now()))

  useEffect(() => {
    const tick = () => setRemaining(computeRemaining(Date.now()))
    tick()

    // Align interval closely to whole-second boundary for crisp ticking
    let intervalId = 0
    const msUntilNextSecond = 1000 - (Date.now() % 1000)
    const timeoutId = window.setTimeout(() => {
      tick()
      intervalId = window.setInterval(tick, 1000)
    }, msUntilNextSecond)

    return () => {
      window.clearTimeout(timeoutId)
      window.clearInterval(intervalId)
    }
  }, [])

  return remaining
}
