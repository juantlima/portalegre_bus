import type { ISODate } from './dates'
import { timetableOn, type Network } from './network'
import type { Line, PatternData, StopId } from './types'

/**
 * Existe alguma sequência de carreiras COM horas por paragem que ligue as duas paragens?
 * (ignora horas e dias — serve só para explicar porque o planeador não encontra nada)
 */
export function canReach(net: Network, from: StopId, to: StopId, date?: ISODate): boolean {
  const next = new Map<StopId, Set<StopId>>()
  for (const line of date ? timetableOn(net, date).lines : net.timetables.flatMap((t) => t.lines))
    for (const p of line.patterns)
      p.stops.forEach((s, i) => {
        const set = next.get(s.stop) ?? new Set()
        for (const after of p.stops.slice(i + 1)) set.add(after.stop)
        next.set(s.stop, set)
      })
  const seen = new Set([from])
  const queue = [from]
  while (queue.length) {
    const s = queue.shift()!
    if (s === to) return true
    for (const n of next.get(s) ?? []) {
      if (seen.has(n)) continue
      seen.add(n)
      queue.push(n)
    }
  }
  return false
}

export interface UntimedRoute {
  line: Line
  pattern: PatternData
  /** paragem onde o horário indica as partidas (ex.: Hospital) */
  origin: StopId
}

/** Carreiras que passam nesta paragem mas sem horas por paragem (ex.: Linha Azul). */
export function untimedRoutesAt(net: Network, stop: StopId): UntimedRoute[] {
  const out: UntimedRoute[] = []
  for (const line of net.lines)
    for (const pattern of line.patterns)
      if (pattern.via?.length && (pattern.via.includes(stop) || pattern.stops.some((s) => s.stop === stop)))
        out.push({ line, pattern, origin: pattern.stops[0].stop })
  return out
}
