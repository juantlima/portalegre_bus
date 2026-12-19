import { Fragment, useMemo } from 'react'
import { LineBadge } from '../components/LineBadge'
import { RouteFields } from '../components/RouteFields'
import { UntimedHelp } from '../components/UntimedHelp'
import { useNow } from '../hooks'
import { dayInfo, type DayInfo } from '../lib/calendar'
import { addDays, formatLongDate, relativeDayLabel } from '../lib/dates'
import { hasDirectConnection, nextDepartures, type Departure } from '../lib/departures'
import { network } from '../lib/network'
import { canReach, untimedRoutesAt } from '../lib/routes'
import { planUntimed } from '../lib/untimed'
import { DAY, formatCountdown, formatDuration, formatTime } from '../lib/time'
import type { StopId } from '../lib/types'

interface Props {
  from: StopId | null
  to: StopId | null
  onFrom: (id: StopId | null) => void
  onTo: (id: StopId | null) => void
  onPlan: () => void
}

export function NowView({ from, to, onFrom, onTo, onPlan }: Props) {
  const now = useNow()
  const today = dayInfo(now.date, network.calendar)
  const departures = useMemo(
    () => (from ? nextDepartures(network, { from, to, date: now.date, minutes: now.minutes, limit: 8 }) : []),
    [from, to, now.date, now.minutes],
  )
  const direct = from && to ? hasDirectConnection(network, from, to, now.date) : true
  // destino/origem só servidos por carreiras sem horas por paragem (ex.: Hospital)
  const untimedPlan = useMemo(
    () => (from && to && !direct && !canReach(network, from, to, now.date) ? planUntimed(network, from, to, now.date, now.minutes) : null),
    [from, to, direct, now.date, now.minutes],
  )
  // carreiras que só têm horas de partida (ex.: Linha Azul) mostram o percurso em texto
  const notes = from
    ? untimedRoutesAt(network, from).flatMap(({ line, pattern }) => (pattern.note ? [{ line, note: pattern.note }] : []))
    : []
  const fromName = from ? network.stopsById.get(from)?.name : null
  const toName = to ? network.stopsById.get(to)?.name : null

  return (
    <div className="view">
      <h1 className="view__title">Próximo autocarro</h1>
      <p className="today">
        <DayLine info={today} today={now.date} />
      </p>
      <RouteFields from={from} to={to} onFrom={onFrom} onTo={onTo} toOptional />

      {!from && (
        <p className="hint">Escolhe a paragem onde estás para ver os próximos autocarros a partir de agora.</p>
      )}

      {!untimedPlan && notes.map(({ line, note }) => (
        <div key={line.id} className="card notice notice--info">
          <p>
            <LineBadge line={line} size="sm" /> <strong>{line.name}:</strong> {note}
          </p>
        </div>
      ))}

      {untimedPlan && from && to && <UntimedHelp plan={untimedPlan} from={from} to={to} />}

      {from && !direct && !untimedPlan && (
        <div className="card notice">
          <p>
            Não há nenhuma linha direta de <strong>{fromName}</strong> para <strong>{toName}</strong>. É preciso fazer
            transbordo.
          </p>
          <button type="button" className="btn btn--primary" onClick={onPlan}>
            Ver viagem com transbordo
          </button>
        </div>
      )}

      {from && direct && departures.length === 0 && (
        <div className="card notice">
          <p>Não há mais autocarros a partir desta paragem hoje nem amanhã{toName ? ` para ${toName}` : ''}.</p>
        </div>
      )}

      {departures.length > 0 && (
        <section aria-label="Próximas partidas">
          <h2 className="section-title">
            Partidas de {fromName}
            {toName ? ` para ${toName}` : ''}
          </h2>
          <ol className="departures">
            {departures.map((d, i) => {
              const day = Math.floor(d.departAt / DAY)
              const prevDay = i === 0 ? 0 : Math.floor(departures[i - 1].departAt / DAY)
              const date = addDays(now.date, day)
              return (
                <Fragment key={`${d.trip.id}@${d.serviceDate}`}>
                  {i === 0 && day > 0 && <li className="day-sep">Já não há mais autocarros hoje.</li>}
                  {day !== prevDay || (i === 0 && day > 0) ? (
                    <li className="day-sep">
                      <DayLine info={dayInfo(date, network.calendar)} today={now.date} />
                    </li>
                  ) : null}
                  <DepartureRow d={d} first={i === 0} nowMinutes={now.minutes} />
                </Fragment>
              )
            })}
          </ol>
          {to && (
            <button type="button" className="btn btn--ghost" onClick={onPlan}>
              Ver mais opções (com transbordos)
            </button>
          )}
        </section>
      )}
    </div>
  )
}

function DayLine({ info, today }: { info: DayInfo; today: string }) {
  const rel = relativeDayLabel(info.date, today)
  const long = formatLongDate(info.date)
  return (
    <>
      <strong className="cap">{rel ? `${rel}, ${long}` : long}</strong>
      {info.holiday && <> · feriado ({info.holiday})</>}
      {' · '}horário de {info.serviceLabel.toLowerCase()}
      {info.note && <> · {info.note}</>}
      {info.specialTimetable && (
        <>
          {' · '}
          <strong>{info.specialTimetable}</strong>
        </>
      )}
    </>
  )
}

function DepartureRow({ d, first, nowMinutes }: { d: Departure; first: boolean; nowMinutes: number }) {
  const wait = d.departAt - nowMinutes
  const showCountdown = wait <= 90

  return (
    <li className={first ? 'departure departure--first' : 'departure'}>
      <div className="departure__time">
        <span className="departure__clock">{formatTime(d.departAt)}</span>
        {showCountdown && <span className={wait <= 5 ? 'chip chip--urgent' : 'chip'}>{formatCountdown(wait)}</span>}
      </div>
      <div className="departure__info">
        <span className="departure__line">
          <LineBadge line={d.trip.line} />
          <span className="departure__headsign">→ {d.trip.headsign}</span>
        </span>
        {d.arriveAt !== null && (
          <span className="departure__arrive">
            Chega às {formatTime(d.arriveAt)} · {formatDuration(d.arriveAt - d.departAt)}
          </span>
        )}
      </div>
    </li>
  )
}
