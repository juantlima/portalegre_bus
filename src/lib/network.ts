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

  for (const line of lines) {
    for (const pattern of line.patterns) {
      const where = `Linha ${line.id}, percurso ${pattern.id}`

      pattern.stops.forEach((ps, i) => {
        if (!stopsById.has(ps.stop)) errors.push(`${where}: paragem desconhecida "${ps.stop}"`)
        if (i > 0 && ps.min < pattern.stops[i - 1].min)
          errors.push(`${where}: os minutos têm de aumentar ao longo do percurso (paragem "${ps.stop}")`)
        const served = linesByStop.get(ps.stop) ?? []
        if (!served.includes(line)) linesByStop.set(ps.stop, [...served, line])
      })

      for (const [service, entries] of Object.entries(pattern.schedule)) {
        if (!calendar.services[service]) {
          errors.push(`${where}: tipo de dia "${service}" não existe em calendar.json`)
          continue
        }
        const list = tripsByService.get(service) ?? []
        entries.forEach((entry, k) => {
          try {
            const stopTimes = toStopTimes(entry, pattern.stops)
            for (let i = 1; i < stopTimes.length; i++) {
              if (stopTimes[i].time < stopTimes[i - 1].time) throw new Error('horas fora de ordem')
            }
            if (stopTimes.length < 2) throw new Error('precisa de pelo menos 2 paragens')
            list.push({
              id: `${pattern.id}:${service}:${k}`,
              line,
              patternId: pattern.id,
              headsign: pattern.headsign,
              service,
              stopTimes,
            })
          } catch (e) {
            errors.push(`${where}, ${service}, entrada ${k + 1}: ${(e as Error).message}`)
          }
        })
        tripsByService.set(service, list)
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

function toStopTimes(entry: ScheduleEntry, stops: PatternStopData[]): StopTime[] {
  if (typeof entry === 'string') {
    const start = parseTime(entry)
    return stops.map((s) => ({ stop: s.stop, time: start + s.min }))
  }
  if (entry.length !== stops.length)
    throw new Error(`tem ${entry.length} horas mas o percurso tem ${stops.length} paragens`)
  const out: StopTime[] = []
  entry.forEach((t, i) => {
    if (t !== null) out.push({ stop: stops[i].stop, time: parseTime(t) })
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
