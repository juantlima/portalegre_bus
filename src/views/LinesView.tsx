import { useMemo, useState } from 'react'
import { ChevronIcon } from '../components/Icons'
import { LineBadge } from '../components/LineBadge'
import { useNow } from '../hooks'
import { dayInfo } from '../lib/calendar'
import { network } from '../lib/network'
import { formatTime } from '../lib/time'
import type { Line } from '../lib/types'

export function LinesView({ lineId, onOpen }: { lineId?: string; onOpen: (id: string | null) => void }) {
  const line = lineId ? network.linesById.get(lineId) : undefined
  if (line) return <LineDetail line={line} onBack={() => onOpen(null)} />

  return (
    <div className="view">
      <h1 className="view__title">Linhas</h1>
      <ul className="lines">
        {network.lines.map((l) => (
          <li key={l.id}>
            <button type="button" className="card line-row" onClick={() => onOpen(l.id)}>
              <LineBadge line={l} />
              <span className="line-row__text">
                <strong>{l.name}</strong>
                <span>{l.description}</span>
              </span>
              <ChevronIcon />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function LineDetail({ line, onBack }: { line: Line; onBack: () => void }) {
  const now = useNow()
  const today = dayInfo(now.date, network.calendar)
  const [patternIdx, setPatternIdx] = useState(0)
  const services = Object.keys(network.calendar.services)
  const [service, setService] = useState(services.includes(today.service) ? today.service : services[0])
  const pattern = line.patterns[patternIdx] ?? line.patterns[0]

  const trips = useMemo(
    () =>
      (network.tripsByService.get(service) ?? [])
        .filter((t) => t.patternId === pattern.id)
        .sort((a, b) => a.stopTimes[0].time - b.stopTimes[0].time),
    [service, pattern.id],
  )
  const nextIdx = service === today.service ? trips.findIndex((t) => t.stopTimes[t.stopTimes.length - 1].time >= now.minutes) : -1

  return (
    <div className="view">
      <button type="button" className="back" onClick={onBack}>
        ‹ Linhas
      </button>
      <h1 className="view__title view__title--line">
        <LineBadge line={line} /> {line.name}
      </h1>
      <p className="subtitle">{line.description}</p>

      <div className="segmented" role="group" aria-label="Sentido">
        {line.patterns.map((p, i) => (
          <button key={p.id} type="button" aria-pressed={i === patternIdx} onClick={() => setPatternIdx(i)}>
            → {p.headsign}
          </button>
        ))}
      </div>
      <div className="segmented" role="group" aria-label="Tipo de dia">
        {services.map((s) => (
          <button key={s} type="button" aria-pressed={s === service} onClick={() => setService(s)}>
            {network.calendar.services[s].label}
          </button>
        ))}
      </div>

      {trips.length === 0 ? (
        <p className="hint">Esta linha não tem viagens neste tipo de dia.</p>
      ) : (
        <div className="timetable card" role="region" aria-label="Horário" tabIndex={0}>
          <table>
            <tbody>
              {pattern.stops.map((ps) => (
                <tr key={ps.stop}>
                  <th scope="row">{network.stopsById.get(ps.stop)?.name ?? ps.stop}</th>
                  {trips.map((t, k) => {
                    const st = t.stopTimes.find((s) => s.stop === ps.stop)
                    return (
                      <td key={t.id} className={k === nextIdx ? 'is-next' : undefined}>
                        {st ? formatTime(st.time) : '—'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nextIdx >= 0 && <p className="hint hint--small">A coluna destacada é o próximo autocarro desta linha.</p>}
    </div>
  )
}
