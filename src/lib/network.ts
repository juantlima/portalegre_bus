import calendarJson from '../data/calendar.json'
import linesJson from '../data/lines.json'
import stopsJson from '../data/stops.json'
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

export interface Network {
  stops: Stop[]
  stopsById: Map<StopId, Stop>
  lines: Line[]
  linesById: Map<string, Line>
  /** linhas que passam em cada paragem */
  linesByStop: Map<StopId, Line[]>
  tripsByService: Map<ServiceId, Trip[]>
  calendar: CalendarData
  /** problemas encontrados nos ficheiros de dados (vazio = tudo bem) */
  errors: string[]
}

export function buildNetwork(stops: Stop[], lines: Line[], calendar: CalendarData): Network {
  const errors: string[] = []
  const stopsById = new Map(stops.map((s) => [s.id, s]))
  if (stopsById.size !== stops.length) errors.push('Há paragens com "id" repetido em stops.json')

  const linesByStop = new Map<StopId, Line[]>()
  const tripsByService = new Map<ServiceId, Trip[]>()
  const lineIds = new Set<string>()

  for (const line of lines) {
    if (lineIds.has(line.id)) errors.push(`Há duas linhas com o id "${line.id}"`)
    lineIds.add(line.id)
    for (const pattern of line.patterns) {
      const where = `${line.name}, percurso ${pattern.id}`

      pattern.stops.forEach((ps, i) => {
        if (!stopsById.has(ps.stop)) errors.push(`${where}: paragem desconhecida "${ps.stop}"`)
        const prev = pattern.stops[i - 1]
        if (prev?.min !== undefined && ps.min !== undefined && ps.min < prev.min)
          errors.push(`${where}: os minutos têm de aumentar ao longo do percurso (paragem "${ps.stop}")`)
        for (const sv of ps.skipOn ?? [])
          if (!calendar.services[sv]) errors.push(`${where}: tipo de dia "${sv}" em skipOn não existe em calendar.json`)
        const served = linesByStop.get(ps.stop) ?? []
        if (!served.includes(line)) linesByStop.set(ps.stop, [...served, line])
      })

      for (const v of pattern.via ?? []) {
        if (!stopsById.has(v)) errors.push(`${where}: paragem desconhecida "${v}" em via`)
        const served = linesByStop.get(v) ?? []
        if (!served.includes(line)) linesByStop.set(v, [...served, line])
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

  return {
    stops: [...stops].sort((a, b) => a.name.localeCompare(b.name, 'pt')),
    stopsById,
    lines,
    linesById: new Map(lines.map((l) => [l.id, l])),
    linesByStop,
    tripsByService,
    calendar,
    errors,
  }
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

export const network: Network = buildNetwork(
  stopsJson as Stop[],
  linesJson as Line[],
  calendarJson as CalendarData,
)

if (network.errors.length > 0) {
  console.warn('Problemas nos dados dos horários:\n' + network.errors.join('\n'))
}
