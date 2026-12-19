import { addDays, type ISODate } from './dates'
import { timetableOn, tripsOn, type Network } from './network'
import { DAY } from './time'
import type { StopId, StopTime, Trip } from './types'

export interface Departure {
  trip: Trip
  /** dia de serviço a que a viagem pertence */
  serviceDate: ISODate
  depart: StopTime
  arrive: StopTime | null
  /** minutos desde a meia-noite do dia da consulta (pode ser > 1440 = dia seguinte) */
  departAt: number
  arriveAt: number | null
}

export interface DepartureQuery {
  from: StopId
  to?: StopId | null
  date: ISODate
  minutes: number
  limit?: number
  /** quantos dias à frente procurar se já não houver autocarros hoje */
  lookaheadDays?: number
}

export function nextDepartures(net: Network, q: DepartureQuery): Departure[] {
  const limit = q.limit ?? 6
  const lookahead = q.lookaheadDays ?? 1
  const to = q.to && q.to !== q.from ? q.to : null
  const out: Departure[] = []

  // -1: viagens de ontem que passam da meia-noite (ex.: "24:30")
  for (let offset = -1; offset <= lookahead; offset++) {
    const serviceDate = addDays(q.date, offset)
    for (const trip of tripsOn(net, serviceDate)) {
      const st = trip.stopTimes
      // a última paragem é chegada, não partida (exceto viagens só com a hora de partida)
      const lastDeparture = st.length === 1 ? 0 : st.length - 2
      for (let i = 0; i <= lastDeparture; i++) {
        if (st[i].stop !== q.from) continue
        const departAt = offset * DAY + st[i].time
        if (departAt < q.minutes) continue
        let arrive: StopTime | null = null
        if (to) {
          arrive = st.slice(i + 1).find((s) => s.stop === to) ?? null
          if (!arrive) continue
        }
        out.push({
          trip,
          serviceDate,
          depart: st[i],
          arrive,
          departAt,
          arriveAt: arrive ? offset * DAY + arrive.time : null,
        })
      }
    }
    // só passa para o dia seguinte se ainda faltarem resultados
    if (offset >= 0 && out.length >= limit) break
  }

  // carreiras circulares passam duas vezes na mesma paragem: se o mesmo autocarro
  // chega ao destino à mesma hora, mostra só a partida mais tarde (a viagem mais curta)
  const best = new Map<string, Departure>()
  for (const d of out) {
    const key = to ? `${d.trip.id}@${d.serviceDate}>${d.arriveAt}` : `${d.trip.id}@${d.serviceDate}#${d.departAt}`
    const prev = best.get(key)
    if (!prev || d.departAt > prev.departAt) best.set(key, d)
  }
  return [...best.values()]
    .sort((a, b) => a.departAt - b.departAt || (a.arriveAt ?? 0) - (b.arriveAt ?? 0))
    .slice(0, limit)
}

/** Há alguma linha que ligue diretamente as duas paragens (no horário em vigor nessa data, ou em qualquer horário)? */
export function hasDirectConnection(net: Network, from: StopId, to: StopId, date?: ISODate): boolean {
  const lines = date ? timetableOn(net, date).lines : net.timetables.flatMap((t) => t.lines)
  return lines.some((line) =>
    line.patterns.some((p) => {
      const i = p.stops.findIndex((s) => s.stop === from)
      return i >= 0 && p.stops.slice(i + 1).some((s) => s.stop === to)
    }),
  )
}
