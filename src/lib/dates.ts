import type { Weekday } from './types'

/** Datas sempre como texto "AAAA-MM-DD" para evitar problemas de fuso horário. */
export type ISODate = string

const WEEKDAYS: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

function toUTC(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function fromUTC(d: Date): ISODate {
  return d.toISOString().slice(0, 10)
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = toUTC(date)
  d.setUTCDate(d.getUTCDate() + days)
  return fromUTC(d)
}

export function weekdayOf(date: ISODate): Weekday {
  return WEEKDAYS[toUTC(date).getUTCDay()]
}

export function makeDate(year: number, month: number, day: number): ISODate {
  return fromUTC(new Date(Date.UTC(year, month - 1, day)))
}

/** Data e hora atuais num fuso horário (por omissão, o de Portalegre). */
export function nowIn(timeZone: string, at: Date = new Date()): { date: ISODate; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0'
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

const dayFormatter = new Intl.DateTimeFormat('pt-PT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

/** "terça-feira, 1 de dezembro" */
export function formatLongDate(date: ISODate): string {
  return dayFormatter.format(toUTC(date))
}

export function relativeDayLabel(date: ISODate, today: ISODate): string | null {
  if (date === today) return 'hoje'
  if (date === addDays(today, 1)) return 'amanhã'
  if (date === addDays(today, -1)) return 'ontem'
  return null
}
