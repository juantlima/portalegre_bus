import calendarJson from '../data/calendar.json'
import stopsJson from '../data/stops.json'
import { dayInfo } from './calendar'
import { addDays, type ISODate } from './dates'
import { parseTime } from './time'
import type {
  CalendarData,
  Line,
  PatternStopData,
  ScheduleEntry,
  ServiceId,
  Stop,
  StopId,
  StopTime,
  Trip,
} from './types'

/** Um horário (um PDF da Câmara): as carreiras e as viagens de cada tipo de dia. */
export interface Timetable {
  id: string
  name: string
  /** período em que está em vigor (sem datas = horário normal, usado fora dos períodos) */
  from?: ISODate
  to?: ISODate
  pdf?: string
  lines: Line[]
  linesById: Map<string, Line>
  tripsByService: Map<ServiceId, Trip[]>
}

export interface Network {
  stops: Stop[]
  stopsById: Map<StopId, Stop>
  /** todas as carreiras de todos os horários (para listas e símbolos) */
  lines: Line[]
  linesById: Map<string, Line>
  /** linhas que passam em cada paragem */
  linesByStop: Map<StopId, Line[]>
  timetables: Timetable[]
  calendar: CalendarData
  /** problemas encontrados nos ficheiros de dados (vazio = tudo bem) */
  errors: string[]
}

/** O horário em vigor num dia (um período especial, ou o horário normal). */
export function timetableOn(net: Network, date: ISODate): Timetable {
  const id = dayInfo(date, net.calendar).timetable
  return net.timetables.find((t) => t.id === id) ?? net.timetables[0]
}

const shortDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/** "Horário de Natal (21/12 a 03/01)" */
export function timetableLabel(t: { name: string; from?: string; to?: string }) {
  return t.from && t.to ? `${t.name} (${shortDate(t.from)} a ${shortDate(t.to)})` : t.name
}

/** Horário temporário em vigor hoje, ou o próximo que começa dentro de `days` dias. */
export function specialTimetableNotice(net: Network, today: ISODate, days = 14) {
  const current = timetableOn(net, today)
  if (current.from) return { kind: 'current' as const, timetable: current }
  const soon = net.timetables
    .filter((t) => t.from && t.from > today && t.from <= addDays(today, days))
    .sort((a, b) => (a.from! < b.from! ? -1 : 1))[0]
  return soon ? { kind: 'upcoming' as const, timetable: soon } : null
}

/** As viagens de um dia: horário em vigor nessa data + tipo de dia (útil, sábado, domingo/feriado). */
export function tripsOn(net: Network, date: ISODate): Trip[] {
  return timetableOn(net, date).tripsByService.get(dayInfo(date, net.calendar).service) ?? []
}

export function buildNetwork(stops: Stop[], timetableFiles: Record<string, Line[]>, calendar: CalendarData): Network {
  const errors: string[] = []
  const stopsById = new Map(stops.map((s) => [s.id, s]))
  if (stopsById.size !== stops.length) errors.push('Há paragens com "id" repetido em stops.json')

  const linesByStop = new Map<StopId, Line[]>()
  const allLines = new Map<string, Line>()
  const timetables: Timetable[] = []

  for (const def of calendar.timetables) {
    const lines = timetableFiles[def.id]
    if (!lines) {
      errors.push(`calendar.json: não existe o ficheiro src/data/horarios/${def.id}.json`)
      continue
    }
    if ((def.from === undefined) !== (def.to === undefined))
      errors.push(`calendar.json: o horário "${def.id}" tem de ter "from" e "to" (ou nenhum dos dois)`)
    const tripsByService = buildTimetable(def.name, lines, stopsById, calendar, errors, linesByStop)
    for (const l of lines) if (!allLines.has(l.id)) allLines.set(l.id, l)
    timetables.push({ ...def, lines, linesById: new Map(lines.map((l) => [l.id, l])), tripsByService })
  }
  // o horário normal (sem datas) é o primeiro, para ser usado por omissão
  timetables.sort((a, b) => Number(a.from !== undefined) - Number(b.from !== undefined))
  if (!timetables.length || timetables[0].from !== undefined)
    errors.push('calendar.json: falta um horário normal (sem "from"/"to") em "timetables"')

  return {
    stops: [...stops].sort((a, b) => a.name.localeCompare(b.name, 'pt')),
    stopsById,
    lines: [...allLines.values()],
    linesById: allLines,
    linesByStop,
    timetables,
    calendar,
    errors,
  }
}

function buildTimetable(
  timetableName: string,
  lines: Line[],
  stopsById: Map<StopId, Stop>,
  calendar: CalendarData,
  errors: string[],
  linesByStop: Map<StopId, Line[]>,
): Map<ServiceId, Trip[]> {
  const tripsByService = new Map<ServiceId, Trip[]>()
  const lineIds = new Set<string>()
  const addServed = (stop: StopId, line: Line) => {
    const served = linesByStop.get(stop) ?? []
    if (!served.some((l) => l.id === line.id)) linesByStop.set(stop, [...served, line])
  }

  for (const line of lines) {
    if (lineIds.has(line.id)) errors.push(`${timetableName}: há duas linhas com o id "${line.id}"`)
    lineIds.add(line.id)
    for (const pattern of line.patterns) {
      const where = `${timetableName}: ${line.name}, percurso ${pattern.id}`

      pattern.stops.forEach((ps, i) => {
        if (!stopsById.has(ps.stop)) errors.push(`${where}: paragem desconhecida "${ps.stop}"`)
        const prev = pattern.stops[i - 1]
        if (prev?.min !== undefined && ps.min !== undefined && ps.min < prev.min)
          errors.push(`${where}: os minutos têm de aumentar ao longo do percurso (paragem "${ps.stop}")`)
        for (const sv of ps.skipOn ?? [])
          if (!calendar.services[sv]) errors.push(`${where}: tipo de dia "${sv}" em skipOn não existe em calendar.json`)
        addServed(ps.stop, line)
      })

      for (const v of pattern.via ?? []) {
        if (!stopsById.has(v)) errors.push(`${where}: paragem desconhecida "${v}" em via`)
        addServed(v, line)
      }

      for (const [key, entries] of Object.entries(pattern.schedule)) {
        for (const service of key.split(',').map((k) => k.trim())) {
          if (!calendar.services[service]) {
            errors.push(`${where}: tipo de dia "${service}" não existe em calendar.json`)
            continue
          }
          const list = tripsByService.get(service) ?? []
          entries.forEach((entry, k) => {
            try {
              const stopTimes = toStopTimes(entry, pattern.stops, service)
              for (let i = 1; i < stopTimes.length; i++) {
                if (stopTimes[i].time < stopTimes[i - 1].time) throw new Error('horas fora de ordem')
              }
              if (stopTimes.length === 0) throw new Error('não tem nenhuma hora')
              const last = stopTimes[stopTimes.length - 1].stop
              list.push({
                id: `${pattern.id}:${service}:${k}`,
                line,
                patternId: pattern.id,
                // o destino real é a última paragem onde esta viagem passa
                headsign: stopTimes.length > 1 ? (stopsById.get(last)?.name ?? pattern.headsign) : pattern.headsign,
                service,
                stopTimes,
                note: pattern.note,
              })
            } catch (e) {
              errors.push(`${where}, ${service}, entrada ${k + 1} (${describe(entry)}): ${(e as Error).message}`)
            }
          })
          tripsByService.set(service, list)
        }
      }
    }
  }
  return tripsByService
}

function describe(entry: ScheduleEntry) {
  return typeof entry === 'string' ? entry : (entry.find((t) => t !== null) ?? '?')
}

function toStopTimes(entry: ScheduleEntry, stops: PatternStopData[], service: ServiceId): StopTime[] {
  const skip = (s: PatternStopData) => s.skipOn?.includes(service) ?? false
  if (typeof entry === 'string') {
    const start = parseTime(entry)
    return stops
      .filter((s) => !skip(s))
      .map((s) => {
        if (s.min === undefined) throw new Error(`falta "min" na paragem "${s.stop}"`)
        return { stop: s.stop, time: start + s.min }
      })
  }
  if (entry.length !== stops.length)
    throw new Error(`tem ${entry.length} horas mas o percurso tem ${stops.length} paragens`)
  const out: StopTime[] = []
  entry.forEach((t, i) => {
    if (t !== null && !skip(stops[i])) out.push({ stop: stops[i].stop, time: parseTime(t) })
  })
  return out
}

// cada ficheiro em src/data/horarios/ é um horário; o nome do ficheiro é o "id" usado em calendar.json
const timetableFiles = Object.fromEntries(
  Object.entries(import.meta.glob<Line[]>('../data/horarios/*.json', { eager: true, import: 'default' })).map(
    ([path, lines]) => [path.replace(/^.*\/|\.json$/g, ''), lines],
  ),
)

export const network: Network = buildNetwork(stopsJson as Stop[], timetableFiles, calendarJson as CalendarData)

if (network.errors.length > 0) {
  console.warn('Problemas nos dados dos horários:\n' + network.errors.join('\n'))
}
