export type StopId = string
export type ServiceId = string

export interface Stop {
  id: StopId
  name: string
}

/**
 * Uma entrada do horário:
 *  - "07:15"  → hora de partida na 1.ª paragem; as restantes horas usam os "min" do percurso.
 *  - ["07:15", null, "07:22", ...] → hora em cada paragem (como numa tabela); null = não passa.
 */
export type ScheduleEntry = string | (string | null)[]

export interface PatternStopData {
  stop: StopId
  /** minutos desde a partida na primeira paragem */
  min: number
}

export interface PatternData {
  id: string
  headsign: string
  stops: PatternStopData[]
  schedule: Record<ServiceId, ScheduleEntry[]>
}

export interface Line {
  id: string
  name: string
  description: string
  color: string
  textColor: string
  patterns: PatternData[]
}

export interface ExtraServiceDay {
  date: string
  service: ServiceId
  note?: string
}

export interface CalendarData {
  timezone: string
  services: Record<ServiceId, { label: string }>
  byWeekday: Record<Weekday, ServiceId>
  holidayService: ServiceId
  /** feriado municipal, formato MM-DD */
  municipalHoliday: string
  extraHolidays: { date: string; name: string }[]
  extraServiceDays: ExtraServiceDay[]
  minTransferMinutes: number
  notice?: string
}

export type Weekday = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'

export interface StopTime {
  stop: StopId
  /** minutos desde a meia-noite do dia de serviço (pode passar de 1440) */
  time: number
}

export interface Trip {
  id: string
  line: Line
  patternId: string
  headsign: string
  service: ServiceId
  stopTimes: StopTime[]
}
