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
  /** minutos desde a partida na primeira paragem (só é preciso quando o horário dá apenas a hora de partida) */
  min?: number
  /** tipos de dia em que o autocarro NÃO passa nesta paragem (ex.: ["dom"]) */
  skipOn?: ServiceId[]
}

export interface PatternData {
  id: string
  /** destino do percurso (o destino de cada viagem é a última paragem onde passa) */
  headsign: string
  /** informação extra mostrada ao utilizador (ex.: percurso sem horas por paragem) */
  note?: string
  /** paragens por onde passa mas sem horas no horário (ex.: Linha Azul) */
  via?: StopId[]
  stops: PatternStopData[]
  /** chave = tipo de dia; vários tipos com o mesmo horário separados por vírgula: "sab,dom" */
  schedule: Record<string, ScheduleEntry[]>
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

export interface TimetableDef {
  /** nome do ficheiro em src/data/horarios/ (sem .json) */
  id: string
  name: string
  /** primeiro e último dia em que está em vigor (AAAA-MM-DD); sem datas = horário normal */
  from?: string
  to?: string
  /** link para o PDF oficial da Câmara (aparece no aviso e no ecrã Carreiras) */
  pdf?: string
}

/** Aparência especial do site numa época do ano (ex.: Natal). Datas MM-DD; pode passar o fim do ano. */
export interface SeasonalTheme {
  id: string
  from: string
  to: string
}

export interface CalendarData {
  timezone: string
  /** horários: o normal (sem datas) e os temporários (com datas), ex.: férias de Natal */
  timetables: TimetableDef[]
  services: Record<ServiceId, { label: string }>
  byWeekday: Record<Weekday, ServiceId>
  holidayService: ServiceId
  /** feriado municipal, formato MM-DD */
  municipalHoliday: string
  extraHolidays: { date: string; name: string }[]
  extraServiceDays: ExtraServiceDay[]
  minTransferMinutes: number
  /** espera máxima num transbordo (evita sugerir esperas de horas ou de uma noite) */
  maxTransferWaitMinutes?: number
  seasonalThemes?: SeasonalTheme[]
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
  note?: string
}
