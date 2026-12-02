import { dayInfo } from './calendar'
import { addDays, type ISODate } from './dates'
import type { Network } from './network'
import { planJourneys, type Journey } from './planner'
import { untimedRoutesAt, type UntimedRoute } from './routes'
import type { StopId } from './types'

/**
 * Lógica para carreiras cujo horário só tem as partidas de uma paragem (ex.: Linha Azul,
 * que só indica as partidas do Hospital). Não sabemos a que horas passa nas outras
 * paragens, por isso:
 *  - para IR até ao Hospital: procura a paragem do percurso a que se chega mais cedo e
 *    manda esperar lá (chegando antes da última partida do dia);
 *  - para SAIR do Hospital: apanha a próxima partida e continua a partir da paragem do
 *    percurso que permite chegar mais cedo ao destino.
 * Se nesse dia já não der, passa para o dia seguinte (até 7 dias).
 */

const MAX_DAYS = 7

export function untimedDepartures(net: Network, route: UntimedRoute, date: ISODate): number[] {
  const service = dayInfo(date, net.calendar).service
  return (net.tripsByService.get(service) ?? [])
    .filter((t) => t.line === route.line && t.patternId === route.pattern.id)
    .map((t) => t.stopTimes[0].time)
    .sort((a, b) => a - b)
}

interface Base {
  route: UntimedRoute
  /** dia da viagem */
  date: ISODate
  dayOffset: number
  /** todas as partidas da carreira nesse dia */
  departures: number[]
}

export interface ToUntimedPlan extends Base {
  kind: 'to'
  /** paragem do percurso onde esperar */
  waitAt: StopId
  /** viagem até essa paragem (null = já se está lá) */
  journey: Journey | null
  /** hora a partir da qual se está na paragem */
  readyAt: number
  /** primeira partida da origem (ex.: Hospital) depois de se chegar à paragem */
  nextDeparture: number
}

export interface FromUntimedPlan extends Base {
  kind: 'from'
  /** partida a apanhar na origem (ex.: Hospital) */
  departure: number
  /** paragem do percurso onde sair */
  getOffAt: StopId
  /** viagem a seguir (null = o destino é a própria paragem do percurso) */
  journey: Journey | null
}

export type UntimedPlan = ToUntimedPlan | FromUntimedPlan

function better(a: Journey, b: Journey | undefined) {
  return !b || a.arr < b.arr || (a.arr === b.arr && a.transfers < b.transfers)
}

export function planToUntimed(net: Network, from: StopId, to: StopId, date: ISODate, minutes: number): ToUntimedPlan | null {
  const route = untimedRoutesAt(net, to).find((r) => r.origin === to)
  if (!route) return null
  const via = route.pattern.via ?? []

  for (let dayOffset = 0; dayOffset <= MAX_DAYS; dayOffset++) {
    const d = addDays(date, dayOffset)
    const departures = untimedDepartures(net, route, d)
    if (departures.length === 0) continue
    const start = dayOffset === 0 ? minutes : 0
    const last = departures[departures.length - 1]
    const base = { kind: 'to' as const, route, date: d, dayOffset, departures }

    if (via.includes(from)) {
      if (start <= last) return { ...base, waitAt: from, journey: null, readyAt: start, nextDeparture: departures.find((t) => t >= start)! }
      continue
    }

    let best: { stop: StopId; journey: Journey } | undefined
    for (const stop of via) {
      const [j] = planJourneys(net, { from, to: stop, date: d, minutes: start, count: 1 })
      // só serve se se chegar antes da última partida do dia (assim apanha-se de certeza)
      if (j && j.arr <= last && better(j, best?.journey)) best = { stop, journey: j }
    }
    if (best) {
      // a primeira partida que se consegue apanhar...
      const target = departures.find((t) => t >= best.journey.arr)!
      // ...e, para não esperar horas na paragem, o autocarro que sai MAIS TARDE e ainda chega a tempo
      let chosen = best
      for (const stop of via) {
        for (const j of planJourneys(net, { from, to: stop, date: d, minutes: start, count: 40 })) {
          if (j.dep > target) break
          if (j.arr > target) continue
          if (j.dep > chosen.journey.dep || (j.dep === chosen.journey.dep && j.transfers < chosen.journey.transfers))
            chosen = { stop, journey: j }
        }
      }
      return { ...base, waitAt: chosen.stop, journey: chosen.journey, readyAt: chosen.journey.arr, nextDeparture: target }
    }
  }
  return null
}

export function planFromUntimed(net: Network, from: StopId, to: StopId, date: ISODate, minutes: number): FromUntimedPlan | null {
  const route = untimedRoutesAt(net, from).find((r) => r.origin === from)
  if (!route) return null
  const via = route.pattern.via ?? []

  for (let dayOffset = 0; dayOffset <= MAX_DAYS; dayOffset++) {
    const d = addDays(date, dayOffset)
    const departures = untimedDepartures(net, route, d)
    const start = dayOffset === 0 ? minutes : 0
    const base = { kind: 'from' as const, route, date: d, dayOffset, departures }

    for (const departure of departures.filter((t) => t >= start)) {
      if (via.includes(to)) return { ...base, departure, getOffAt: to, journey: null }
      let best: { stop: StopId; journey: Journey } | undefined
      for (const stop of via) {
        // a hora a que a Linha Azul chega à paragem não é conhecida: usa a hora de partida
        // do Hospital como limite inferior (a viagem seguinte é aproximada)
        const [j] = planJourneys(net, { from: stop, to, date: d, minutes: departure, count: 1 })
        if (j && j.arr < 24 * 60 && better(j, best?.journey)) best = { stop, journey: j }
      }
      if (best) return { ...base, departure, getOffAt: best.stop, journey: best.journey }
    }
  }
  return null
}

export function planUntimed(net: Network, from: StopId, to: StopId, date: ISODate, minutes: number): UntimedPlan | null {
  return planToUntimed(net, from, to, date, minutes) ?? planFromUntimed(net, from, to, date, minutes)
}
