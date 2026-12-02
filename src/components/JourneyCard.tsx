import { network } from '../lib/network'
import type { Journey } from '../lib/planner'
import { DAY, formatDuration, formatTime } from '../lib/time'
import type { StopId } from '../lib/types'
import { TransferIcon } from './Icons'
import { LineBadge } from './LineBadge'

function timeLabel(abs: number) {
  const days = Math.floor(abs / DAY)
  return (
    <>
      {formatTime(abs)}
      {days > 0 && <sup className="plus-day">+{days}</sup>}
    </>
  )
}

export function JourneyCard({ journey, defaultOpen, as = 'li' }: { journey: Journey; defaultOpen: boolean; as?: 'li' | 'div' }) {
  const name = (id: StopId) => network.stopsById.get(id)?.name ?? id
  const Wrapper = as
  return (
    <Wrapper>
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
    </Wrapper>
  )
}
