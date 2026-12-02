import { useMemo, useState } from 'react'
import { TransferIcon } from '../components/Icons'
import { LineBadge } from '../components/LineBadge'
import { RouteFields } from '../components/RouteFields'
import { useNow } from '../hooks'
import { dayInfo } from '../lib/calendar'
import { addDays, formatLongDate, relativeDayLabel, type ISODate } from '../lib/dates'
import { network } from '../lib/network'
import { planJourneys, type Journey } from '../lib/planner'
import { canReach, untimedRoutesAt } from '../lib/routes'
import { DAY, formatDuration, formatTime, parseTime } from '../lib/time'
import type { ServiceId, StopId } from '../lib/types'

interface Props {
  from: StopId | null
  to: StopId | null
  onFrom: (id: StopId | null) => void
  onTo: (id: StopId | null) => void
}

export function PlanView({ from, to, onFrom, onTo }: Props) {
  const now = useNow()
  // null = "agora" (acompanha o relógio)
  const [custom, setCustom] = useState<{ date: ISODate; time: string } | null>(null)
  const date = custom?.date ?? now.date
  const minutes = custom ? safeParse(custom.time) : now.minutes
  const info = dayInfo(date, network.calendar)

  const journeys = useMemo(
    () => (from && to && from !== to ? planJourneys(network, { from, to, date, minutes, count: 4 }) : []),
    [from, to, date, minutes],
  )

  const setDay = (d: ISODate) => setCustom({ date: d, time: custom?.time ?? formatTime(now.minutes) })

  return (
    <div className="view">
      <h1 className="view__title">Planear viagem</h1>
      <RouteFields from={from} to={to} onFrom={onFrom} onTo={onTo} />

      <div className="card when">
        <div className="segmented" role="group" aria-label="Quando">
          <button type="button" aria-pressed={!custom} onClick={() => setCustom(null)}>
            Agora
          </button>
          <button type="button" aria-pressed={!!custom && custom.date === now.date} onClick={() => setDay(now.date)}>
            Hoje
          </button>
          <button
            type="button"
            aria-pressed={!!custom && custom.date === addDays(now.date, 1)}
            onClick={() => setDay(addDays(now.date, 1))}
          >
            Amanhã
          </button>
        </div>
        <div className="when__inputs">
          <label className="input">
            <span>Dia</span>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setCustom({ date: e.target.value, time: custom?.time ?? formatTime(minutes) })}
            />
          </label>
          <label className="input">
            <span>Hora de partida</span>
            <input
              type="time"
              value={custom?.time ?? formatTime(now.minutes)}
              onChange={(e) => e.target.value && setCustom({ date, time: e.target.value })}
            />
          </label>
        </div>
        <p className="when__service">
          <span className="cap">{relativeDayLabel(date, now.date) ?? formatLongDate(date)}</span>
          {' · '}horário de <strong>{info.serviceLabel.toLowerCase()}</strong>
          {info.holiday && <> · feriado ({info.holiday})</>}
          {info.note && <> · {info.note}</>}
        </p>
      </div>

      {(!from || !to) && <p className="hint">Escolhe a origem e o destino para ver as melhores ligações, com ou sem transbordo.</p>}

      {from && to && from !== to && journeys.length === 0 && (
        <NoJourney from={from} to={to} service={info.service} minutes={minutes} onFrom={onFrom} onTo={onTo} />
      )}

      {journeys.length > 0 && (
        <section aria-label="Opções de viagem">
          <h2 className="section-title">Opções</h2>
          <ol className="journeys">
            {journeys.map((j, i) => (
              <JourneyCard key={j.legs.map((l) => l.trip.id).join() + j.dep} journey={j} defaultOpen={i === 0} />
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

function safeParse(t: string) {
  try {
    return parseTime(t)
  } catch {
    return 0
  }
}

function timeLabel(abs: number) {
  const days = Math.floor(abs / DAY)
  return (
    <>
      {formatTime(abs)}
      {days > 0 && <sup className="plus-day">+{days}</sup>}
    </>
  )
}

function JourneyCard({ journey, defaultOpen }: { journey: Journey; defaultOpen: boolean }) {
  const name = (id: StopId) => network.stopsById.get(id)?.name ?? id
  return (
    <li>
      <details className="card journey" open={defaultOpen}>
        <summary className="journey__summary">
          <span className="journey__times">
            {timeLabel(journey.dep)} <span className="arrow">→</span> {timeLabel(journey.arr)}
          </span>
          <span className="journey__meta">
            {formatDuration(journey.arr - journey.dep)} ·{' '}
            {journey.transfers === 0 ? 'direto' : `${journey.transfers} transbordo${journey.transfers > 1 ? 's' : ''}`}
          </span>
          <span className="journey__lines">
            {journey.legs.map((l, i) => (
              <span key={i} className="journey__line-step">
                {i > 0 && <span className="journey__sep">›</span>}
                <LineBadge line={l.trip.line} size="sm" />
              </span>
            ))}
          </span>
        </summary>

        <ol className="legs">
          {journey.legs.map((leg, i) => {
            const prev = journey.legs[i - 1]
            const stopsCount = leg.toIdx - leg.fromIdx
            return (
              <li key={i} className="leg">
                {prev && (
                  <div className="transfer">
                    <TransferIcon />
                    <span>
                      Transbordo em <strong>{name(leg.from)}</strong> · espera {formatDuration(leg.dep - prev.arr)}
                    </span>
                  </div>
                )}
                <div className="leg__body" style={{ ['--line' as string]: leg.trip.line.color }}>
                  <div className="leg__stop">
                    <span className="leg__time">{timeLabel(leg.dep)}</span>
                    <span className="leg__name">{name(leg.from)}</span>
                  </div>
                  <div className="leg__ride">
                    <LineBadge line={leg.trip.line} size="sm" />
                    <span>
                      {leg.trip.line.name} → {leg.trip.headsign}
                    </span>
                    <span className="leg__count">
                      {stopsCount} paragem{stopsCount > 1 ? 's' : ''} · {formatDuration(leg.arr - leg.dep)}
                    </span>
                  </div>
                  <div className="leg__stop">
                    <span className="leg__time">{timeLabel(leg.arr)}</span>
                    <span className="leg__name">{name(leg.to)}</span>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </details>
    </li>
  )
}

function NoJourney({
  from,
  to,
  service,
  minutes,
  onFrom,
  onTo,
}: {
  from: StopId
  to: StopId
  service: ServiceId
  minutes: number
  onFrom: (id: StopId | null) => void
  onTo: (id: StopId | null) => void
}) {
  const name = (id: StopId) => network.stopsById.get(id)?.name ?? id

  if (canReach(network, from, to)) {
    return (
      <div className="card notice">
        <p>Não há mais ligações a partir desta hora (nem no dia seguinte). Experimenta outro dia ou hora.</p>
      </div>
    )
  }

  // carreiras sem horas por paragem (ex.: Linha Azul) na origem ou no destino
  const atTo = untimedRoutesAt(network, to).filter((r) => r.origin === to)
  const atFrom = untimedRoutesAt(network, from).filter((r) => r.origin === from)
  const routes = [...atTo, ...atFrom.filter((r) => !atTo.includes(r))]

  return (
    <div className="card notice">
      <p>
        Não há nenhuma carreira com horário completo que ligue <strong>{name(from)}</strong> a <strong>{name(to)}</strong>.
      </p>
      {routes.map(({ line, pattern, origin }) => {
        const departures = (network.tripsByService.get(service) ?? [])
          .filter((t) => t.line === line && t.patternId === pattern.id)
          .map((t) => t.stopTimes[0].time)
          .sort((a, b) => a - b)
        const via = (pattern.via ?? []).filter((v) => v !== from && v !== to)
        const goingTo = origin === to
        return (
          <div key={pattern.id} className="untimed">
            <p>
              <LineBadge line={line} size="sm" /> <strong>{line.name}</strong> vai ao {name(origin)}, mas o horário só
              indica as partidas do {name(origin)}:
            </p>
            {departures.length > 0 ? (
              <p className="untimed__times">
                {departures.map((t) => (
                  <span key={t} className={t < minutes ? 'untimed__time is-past' : 'untimed__time'}>
                    {formatTime(t)}
                  </span>
                ))}
              </p>
            ) : (
              <p className="untimed__times">Não tem partidas neste tipo de dia.</p>
            )}
            {pattern.note && <p className="untimed__note">{pattern.note}</p>}
            {via.length > 0 && (
              <>
                <p>
                  {goingTo
                    ? `Podes ir até uma destas paragens e apanhar lá a ${line.name}:`
                    : `Apanha a ${line.name} no ${name(origin)} e sai numa destas paragens; depois planeia o resto:`}
                </p>
                <div className="chips">
                  {via.map((v) => (
                    <button key={v} type="button" className="btn btn--chip" onClick={() => (goingTo ? onTo(v) : onFrom(v))}>
                      {goingTo ? `Planear até ${name(v)}` : `Planear a partir de ${name(v)}`}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
