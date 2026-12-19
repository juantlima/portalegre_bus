import { useMemo, useState } from 'react'
import { JourneyCard } from '../components/JourneyCard'
import { UntimedHelp } from '../components/UntimedHelp'
import { RouteFields } from '../components/RouteFields'
import { useNow } from '../hooks'
import { dayInfo } from '../lib/calendar'
import { addDays, formatLongDate, relativeDayLabel, type ISODate } from '../lib/dates'
import { network } from '../lib/network'
import { planJourneys } from '../lib/planner'
import { canReach } from '../lib/routes'
import { planUntimed } from '../lib/untimed'
import { formatTime, parseTime } from '../lib/time'
import type { StopId } from '../lib/types'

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
          {info.specialTimetable && (
            <>
              {' · '}
              <strong>{info.specialTimetable}</strong>
            </>
          )}
        </p>
      </div>

      {(!from || !to) && <p className="hint">Escolhe a origem e o destino para ver as melhores ligações, com ou sem transbordo.</p>}

      {from && to && from !== to && journeys.length === 0 && (
        <NoJourney from={from} to={to} date={date} minutes={minutes} />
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

function NoJourney({
  from,
  to,
  date,
  minutes,
}: {
  from: StopId
  to: StopId
  date: ISODate
  minutes: number
}) {
  const name = (id: StopId) => network.stopsById.get(id)?.name ?? id
  if (canReach(network, from, to, date)) {
    return (
      <div className="card notice">
        <p>Não há mais ligações a partir desta hora (nem no dia seguinte). Experimenta outro dia ou hora.</p>
      </div>
    )
  }
  const plan = planUntimed(network, from, to, date, minutes)
  if (plan) return <UntimedHelp plan={plan} from={from} to={to} />
  return (
    <div className="card notice">
      <p>
        Não há nenhuma carreira que ligue <strong>{name(from)}</strong> a <strong>{name(to)}</strong>.
      </p>
    </div>
  )
}
