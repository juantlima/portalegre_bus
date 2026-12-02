import { useState } from 'react'
import { ChevronIcon } from '../components/Icons'
import { LineBadge } from '../components/LineBadge'
import { useNow } from '../hooks'
import { dayInfo } from '../lib/calendar'
import { network } from '../lib/network'
import { formatTime } from '../lib/time'
import type { Line, ServiceId } from '../lib/types'

export function LinesView({ lineId, onOpen }: { lineId?: string; onOpen: (id: string | null) => void }) {
  const line = lineId ? network.linesById.get(lineId) : undefined
  if (line) return <LineDetail key={line.id} line={line} onBack={() => onOpen(null)} />

  return (
    <div className="view">
      <h1 className="view__title">Carreiras</h1>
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

const hasTrips = (line: Line, patternId: string, service: ServiceId) =>
  (network.tripsByService.get(service) ?? []).some((t) => t.line === line && t.patternId === patternId)

function LineDetail({ line, onBack }: { line: Line; onBack: () => void }) {
  const now = useNow()
  const today = dayInfo(now.date, network.calendar)
  const services = Object.keys(network.calendar.services).filter((s) => line.patterns.some((p) => hasTrips(line, p.id, s)))
  const [service, setService] = useState(services.includes(today.service) ? today.service : services[0])
  const patterns = line.patterns.filter((p) => hasTrips(line, p.id, service))
  const [patternId, setPatternId] = useState(patterns[0]?.id)
  const pattern = patterns.find((p) => p.id === patternId) ?? patterns[0]

  const trips = (network.tripsByService.get(service) ?? [])
    .filter((t) => t.line === line && t.patternId === pattern?.id)
    .sort((a, b) => a.stopTimes[0].time - b.stopTimes[0].time)
  const runsToday = service === today.service
  const nextIdx = runsToday ? trips.findIndex((t) => t.stopTimes[t.stopTimes.length - 1].time >= now.minutes) : -1
  // horas de cada viagem por posição no percurso (as circulares repetem paragens)
  const columns = trips.map((t) => {
    const cells: (number | null)[] = []
    let j = 0
    for (const ps of pattern?.stops ?? []) {
      const st = t.stopTimes[j]
      if (st && st.stop === ps.stop) {
        cells.push(st.time)
        j++
      } else cells.push(null)
    }
    return cells
  })

  return (
    <div className="view">
      <button type="button" className="back" onClick={onBack}>
        ‹ Carreiras
      </button>
      <h1 className="view__title view__title--line">
        <LineBadge line={line} /> {line.name}
      </h1>
      <p className="subtitle">{line.description}</p>

      {services.length > 1 && (
        <div className="segmented" role="group" aria-label="Tipo de dia">
          {services.map((s) => (
            <button key={s} type="button" aria-pressed={s === service} onClick={() => setService(s)}>
              {network.calendar.services[s].label}
            </button>
          ))}
        </div>
      )}
      {services.length === 1 && <p className="hint hint--small">Só tem serviço em: {network.calendar.services[service].label.toLowerCase()}.</p>}

      {patterns.length > 1 && (
        <div className="segmented" role="group" aria-label="Sentido">
          {patterns.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === pattern?.id} onClick={() => setPatternId(p.id)}>
              → {p.headsign}
            </button>
          ))}
        </div>
      )}

      {pattern?.note && <div className="card notice">{pattern.note}</div>}

      {!pattern || trips.length === 0 ? (
        <p className="hint">Esta carreira não tem viagens neste tipo de dia.</p>
      ) : (
        <div className="timetable card" role="region" aria-label="Horário" tabIndex={0}>
          <table>
            <tbody>
              {pattern.stops.map((ps, row) => (
                <tr key={row}>
                  <th scope="row">{network.stopsById.get(ps.stop)?.name ?? ps.stop}</th>
                  {columns.map((cells, k) => (
                    <td key={trips[k].id} className={k === nextIdx ? 'is-next' : undefined}>
                      {cells[row] === null ? '—' : formatTime(cells[row])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nextIdx >= 0 && <p className="hint hint--small">A coluna destacada é o próximo autocarro desta carreira.</p>}
      {!runsToday && (
        <p className="hint hint--small">Hoje é dia de horário de {today.serviceLabel.toLowerCase()}.</p>
      )}
    </div>
  )
}
