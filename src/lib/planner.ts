import { dayInfo } from './calendar'
import { addDays, type ISODate } from './dates'
import type { Network } from './network'
import { DAY } from './time'
import type { StopId, Trip } from './types'

/**
 * Planeador de viagens com transbordos.
 * Usa o "Connection Scan Algorithm": cada troço entre duas paragens seguidas de uma
 * viagem é uma "ligação"; percorrem-se por ordem de partida e guarda-se a hora mais
 * cedo a que se consegue chegar a cada paragem.
 */

interface Connection {
  trip: Trip
  tripKey: string
  from: StopId
  to: StopId
  fromIdx: number
  toIdx: number
  dep: number
  arr: number
}

export interface Leg {
  trip: Trip
  from: StopId
  to: StopId
  /** índices em trip.stopTimes */
  fromIdx: number
  toIdx: number
  dep: number
  arr: number
}

export interface Journey {
  legs: Leg[]
  dep: number
  arr: number
  transfers: number
}

export interface PlanQuery {
  from: StopId
  to: StopId
  date: ISODate
  /** minutos desde a meia-noite de `date` */
  minutes: number
  count?: number
}

const cache = new Map<string, Connection[]>()

function connectionsFor(net: Network, date: ISODate): Connection[] {
  const cached = cache.get(date)
  if (cached) return cached
  const conns: Connection[] = []
  for (let offset = -1; offset <= 1; offset++) {
    const serviceDate = addDays(date, offset)
    const service = dayInfo(serviceDate, net.calendar).service
    for (const trip of net.tripsByService.get(service) ?? []) {
      const tripKey = `${trip.id}@${serviceDate}`
      const st = trip.stopTimes
      for (let i = 0; i < st.length - 1; i++) {
        conns.push({
          trip,
          tripKey,
          from: st[i].stop,
          to: st[i + 1].stop,
          fromIdx: i,
          toIdx: i + 1,
          dep: offset * DAY + st[i].time,
          arr: offset * DAY + st[i + 1].time,
        })
      }
    }
  }
  conns.sort((a, b) => a.dep - b.dep || a.arr - b.arr)
  cache.set(date, conns)
  return conns
}

function firstIndexFrom(conns: Connection[], time: number): number {
  let lo = 0
  let hi = conns.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (conns[mid].dep < time) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function earliestJourney(
  net: Network,
  conns: Connection[],
  from: StopId,
  to: StopId,
  start: number,
): Journey | null {
  if (from === to) return null
  const transfer = net.calendar.minTransferMinutes
  const arrival = new Map<StopId, number>([[from, start]])
  const ready = new Map<StopId, number>([[from, start]])
  const legsTo = new Map<StopId, number>([[from, 0]])
  const boarded = new Map<string, { conn: Connection; legsBefore: number }>()
  const pointer = new Map<StopId, { board: Connection; alight: Connection }>()
  let best = Infinity

  for (let k = firstIndexFrom(conns, start); k < conns.length; k++) {
    const c = conns[k]
    if (c.dep >= best) break
    let b = boarded.get(c.tripKey)
    if ((ready.get(c.from) ?? Infinity) <= c.dep) {
      // entra neste autocarro aqui se ainda não estava nele, ou se apanhá-lo
      // nesta paragem evita transbordos (ex.: não andar para trás só para o apanhar antes)
      const legsBefore = legsTo.get(c.from) ?? 0
      if (!b || legsBefore < b.legsBefore) {
        b = { conn: c, legsBefore }
        boarded.set(c.tripKey, b)
      }
    }
    if (!b) continue
    const legs = b.legsBefore + 1
    const current = arrival.get(c.to) ?? Infinity
    if (c.arr < current || (c.arr === current && legs < (legsTo.get(c.to) ?? Infinity))) {
      if (c.to === from) continue
      arrival.set(c.to, c.arr)
      ready.set(c.to, c.arr + transfer)
      legsTo.set(c.to, legs)
      pointer.set(c.to, { board: b.conn, alight: c })
      if (c.to === to) best = c.arr
    }
  }

  if (best === Infinity) return null

  const legs: Leg[] = []
  let stop = to
  for (let guard = 0; stop !== from; guard++) {
    const p = pointer.get(stop)
    if (!p || guard > 50) return null
    legs.unshift({
      trip: p.board.trip,
      from: p.board.from,
      to: stop,
      fromIdx: p.board.fromIdx,
      toIdx: p.alight.toIdx,
      dep: p.board.dep,
      arr: p.alight.arr,
    })
    stop = p.board.from
  }
  return { legs, dep: legs[0].dep, arr: best, transfers: legs.length - 1 }
}

/** Devolve até `count` opções de viagem a partir da hora pedida. */
export function planJourneys(net: Network, q: PlanQuery): Journey[] {
  const conns = connectionsFor(net, q.date)
  const count = q.count ?? 4
  const maxWait = net.calendar.maxTransferWaitMinutes ?? Infinity
  const out: Journey[] = []
  let t = q.minutes

  while (out.length < count) {
    let j = earliestJourney(net, conns, q.from, q.to, t)
    if (!j) break
    // sair o mais tarde possível chegando à mesma hora (evita esperas desnecessárias,
    // como passar a noite num transbordo). Continua a procurar mesmo que pelo meio
    // apareçam alternativas com mais transbordos.
    let probe = j
    for (;;) {
      const later = earliestJourney(net, conns, q.from, q.to, probe.dep + 1)
      if (!later || later.arr !== j.arr) break
      probe = later
      if (later.transfers <= j.transfers) j = later
    }
    t = probe.dep + 1
    // descarta viagens com esperas enormes num transbordo (ex.: passar a noite numa paragem)
    const longestWait = Math.max(0, ...j.legs.slice(1).map((l, i) => l.dep - j.legs[i].arr))
    if (longestWait > maxWait) continue
    out.push(j)
  }
  return out
}
