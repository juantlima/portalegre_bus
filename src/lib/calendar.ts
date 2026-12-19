import { addDays, makeDate, weekdayOf, type ISODate } from './dates'
import type { CalendarData, ServiceId } from './types'

/** Domingo de Páscoa (algoritmo gregoriano anónimo). */
export function easterSunday(year: number): ISODate {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return makeDate(year, month, day)
}

const FIXED_NATIONAL: [string, string][] = [
  ['01-01', 'Ano Novo'],
  ['04-25', 'Dia da Liberdade'],
  ['05-01', 'Dia do Trabalhador'],
  ['06-10', 'Dia de Portugal'],
  ['08-15', 'Assunção de Nossa Senhora'],
  ['10-05', 'Implantação da República'],
  ['11-01', 'Dia de Todos os Santos'],
  ['12-01', 'Restauração da Independência'],
  ['12-08', 'Imaculada Conceição'],
  ['12-25', 'Natal'],
]

export function holidaysOf(year: number, cal: CalendarData): Map<ISODate, string> {
  const map = new Map<ISODate, string>()
  for (const [md, name] of FIXED_NATIONAL) map.set(`${year}-${md}`, name)
  const easter = easterSunday(year)
  map.set(addDays(easter, -2), 'Sexta-feira Santa')
  map.set(easter, 'Páscoa')
  map.set(addDays(easter, 60), 'Corpo de Deus')
  map.set(`${year}-${cal.municipalHoliday}`, 'Feriado Municipal de Portalegre')
  for (const h of cal.extraHolidays) {
    if (h.date.startsWith(`${year}-`)) map.set(h.date, h.name)
  }
  return map
}

export function holidayName(date: ISODate, cal: CalendarData): string | null {
  return holidaysOf(Number(date.slice(0, 4)), cal).get(date) ?? null
}

export interface DayInfo {
  date: ISODate
  service: ServiceId
  serviceLabel: string
  holiday: string | null
  note: string | null
  /** id do horário em vigor nesse dia */
  timetable: string
  /** nome do horário, só quando é um horário temporário (ex.: férias de Natal) */
  specialTimetable: string | null
}

/** Horário em vigor numa data: o período especial que a inclui, ou o horário normal. */
export function timetableFor(date: ISODate, cal: CalendarData) {
  return (
    cal.timetables.find((t) => t.from && t.to && t.from <= date && date <= t.to) ??
    cal.timetables.find((t) => !t.from && !t.to) ??
    cal.timetables[0]
  )
}

export function dayInfo(date: ISODate, cal: CalendarData): DayInfo {
  const holiday = holidayName(date, cal)
  const override = cal.extraServiceDays.find((d) => d.date === date)
  const service = override?.service ?? (holiday ? cal.holidayService : cal.byWeekday[weekdayOf(date)])
  const tt = timetableFor(date, cal)
  return {
    date,
    service,
    serviceLabel: cal.services[service]?.label ?? service,
    holiday,
    note: override?.note ?? null,
    timetable: tt?.id ?? '',
    specialTimetable: tt?.from ? tt.name : null,
  }
}

export function serviceFor(date: ISODate, cal: CalendarData): ServiceId {
  return dayInfo(date, cal).service
}

/** Tema da época (ex.: "natal") ativo numa data, ou null. Repete-se todos os anos. */
export function seasonalTheme(date: ISODate, cal: CalendarData): string | null {
  const md = date.slice(5)
  const theme = cal.seasonalThemes?.find(({ from, to }) =>
    from <= to ? from <= md && md <= to : md >= from || md <= to,
  )
  return theme?.id ?? null
}
