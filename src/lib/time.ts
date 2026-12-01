export const DAY = 24 * 60

const TIME_RE = /^(\d{1,2}):(\d{2})$/

export function parseTime(value: string): number {
  const m = TIME_RE.exec(value.trim())
  if (!m) throw new Error(`Hora inválida: "${value}" (usa o formato HH:MM)`)
  const h = Number(m[1])
  const min = Number(m[2])
  if (min > 59 || h > 30) throw new Error(`Hora inválida: "${value}"`)
  return h * 60 + min
}

export function formatTime(minutes: number): string {
  const m = ((minutes % DAY) + DAY) % DAY
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}

/** "agora", "em 5 min", "em 1 h 10" */
export function formatCountdown(minutes: number): string {
  if (minutes <= 0) return 'agora'
  return `em ${formatDuration(minutes)}`
}
