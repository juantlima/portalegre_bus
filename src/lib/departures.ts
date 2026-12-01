import { dayInfo } from './calendar'
import { addDays, type ISODate } from './dates'
import type { Network } from './network'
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
    const service = dayInfo(serviceDate, net.calendar).service
    for (const trip of net.tripsByService.get(service) ?? []) {
      const st = trip.stopTimes
      for (let i = 0; i < st.length - 1; i++) {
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

  out.sort((a, b) => a.departAt - b.departAt || (a.arriveAt ?? 0) - (b.arriveAt ?? 0))
  return out.slice(0, limit)
}

/** Há alguma linha que ligue diretamente as duas paragens (em qualquer dia)? */
export function hasDirectConnection(net: Network, from: StopId, to: StopId): boolean {
  return net.lines.some((line) =>
    line.patterns.some((p) => {
      const i = p.stops.findIndex((s) => s.stop === from)
      return i >= 0 && p.stops.slice(i + 1).some((s) => s.stop === to)
    }),
  )
}
