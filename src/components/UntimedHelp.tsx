import { useNow } from '../hooks'
import { formatLongDate, relativeDayLabel } from '../lib/dates'
import { network } from '../lib/network'
import { formatTime } from '../lib/time'
import type { StopId } from '../lib/types'
import type { UntimedPlan } from '../lib/untimed'
import { JourneyCard } from './JourneyCard'
import { LineBadge } from './LineBadge'

const name = (id: StopId) => network.stopsById.get(id)?.name ?? id

/** Explica como usar uma carreira que só tem as horas de partida (ex.: Linha Azul). */
export function UntimedHelp({ plan, from, to }: { plan: UntimedPlan; from: StopId; to: StopId }) {
  const now = useNow()
  const { line, origin, pattern } = plan.route
  const rel = relativeDayLabel(plan.date, now.date)
  const dayText = rel ? `${rel}, ${formatLongDate(plan.date)}` : formatLongDate(plan.date)
  const changedDay = plan.date !== now.date && plan.dayOffset > 0
  const badge = <LineBadge line={line} size="sm" />

  return (
    <div className="card notice untimed">
      <p>
        {badge} O {name(origin)} só tem a <strong>{line.name}</strong>, e o horário só indica as partidas do{' '}
        {name(origin)}. A hora a que passa nas outras paragens não é conhecida.
      </p>

      {changedDay && (
        <p className="untimed__day">
          Já não dá para hoje — a sugestão é para <strong className="cap">{dayText}</strong>.
        </p>
      )}

      {plan.kind === 'to' ? (
        <>
          {plan.journey ? (
            <>
              <p className="step">
                <span className="step__n">1</span>
                <span>
                  A {line.name} não passa em <strong>{name(from)}</strong>. Vai até <strong>{name(plan.waitAt)}</strong>, por
                  onde ela passa:
                </span>
              </p>
              <JourneyCard as="div" journey={plan.journey} defaultOpen />
            </>
          ) : (
            <p className="step">
              <span className="step__n">1</span>
              <span>
                A {line.name} passa aqui, em <strong>{name(plan.waitAt)}</strong>.
              </span>
            </p>
          )}
          <p className="step">
            <span className="step__n">2</span>
            <span>
              Espera em <strong>{name(plan.waitAt)}</strong> pela {line.name}, que vai até ao {name(to)}. A primeira que sai
              do {name(origin)} depois de lá estares é a das <strong>{formatTime(plan.nextDeparture)}</strong>; passa em{' '}
              {name(plan.waitAt)} alguns minutos depois.
            </span>
          </p>
        </>
      ) : (
        <>
          <p className="step">
            <span className="step__n">1</span>
            <span>
              Apanha a {line.name} no {name(origin)} às <strong>{formatTime(plan.departure)}</strong> e sai em{' '}
              <strong>{name(plan.getOffAt)}</strong>
              {plan.journey ? '.' : ' (hora de chegada não indicada no horário).'}
            </span>
          </p>
          {plan.journey && (
            <>
              <p className="step">
                <span className="step__n">2</span>
                <span>
                  Depois, de <strong>{name(plan.getOffAt)}</strong> até <strong>{name(to)}</strong> (se a {line.name}{' '}
                  chegar a tempo; se não, apanha o seguinte):
                </span>
              </p>
              <JourneyCard as="div" journey={plan.journey} defaultOpen />
            </>
          )}
        </>
      )}

      <div>
        <p className="untimed__label">
          Partidas da {line.name} no {name(origin)} ({rel ?? formatLongDate(plan.date)}):
        </p>
        <p className="untimed__times">
          {plan.departures.map((t) => {
            const isNext = plan.kind === 'to' ? t === plan.nextDeparture : t === plan.departure
            const past = plan.kind === 'to' ? t < plan.readyAt : t < plan.departure
            return (
              <span key={t} className={`untimed__time${past ? ' is-past' : ''}${isNext ? ' is-next' : ''}`}>
                {formatTime(t)}
              </span>
            )
          })}
        </p>
      </div>
      {pattern.note && <p className="untimed__note">{pattern.note}</p>}
    </div>
  )
}

