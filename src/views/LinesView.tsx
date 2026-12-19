import { useState } from 'react'
import { ChevronIcon, ExternalIcon } from '../components/Icons'
import { LineBadge } from '../components/LineBadge'
import { useNow } from '../hooks'
import { dayInfo } from '../lib/calendar'
import { network, timetableLabel, timetableOn, type Timetable } from '../lib/network'
import { formatTime } from '../lib/time'
import type { ServiceId } from '../lib/types'

export function LinesView({ lineId, onOpen }: { lineId?: string; onOpen: (id: string | null) => void }) {
  const now = useNow()
  const line = lineId ? network.linesById.get(lineId) : undefined
  if (line) return <LineDetail key={line.id} lineId={line.id} onBack={() => onOpen(null)} />
  const current = timetableOn(network, now.date)

  return (
    <div className="view">
      <h1 className="view__title">Carreiras</h1>
      {current.from && (
        <p className="hint hint--small">
          Em vigor hoje: <strong>{timetableLabel(current)}</strong>.
        </p>
      )}
      <ul className="lines">
        {network.lines.map((l) => {
          const runsNow = current.linesById.has(l.id)
          return (
            <li key={l.id}>
              <button type="button" className="card line-row" onClick={() => onOpen(l.id)}>
                <LineBadge line={l} />
                <span className="line-row__text">
                  <strong>{l.name}</strong>
                  <span>{l.description}</span>
                  {!runsNow && <span className="line-row__off">Não circula durante o {current.name.replace(/^Horário/, 'horário')}</span>}
                </span>
                <ChevronIcon />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const tripsOf = (tt: Timetable, service: ServiceId, lineId: string, patternId?: string) =>
  (tt.tripsByService.get(service) ?? []).filter((t) => t.line.id === lineId && (!patternId || t.patternId === patternId))

function LineDetail({ lineId, onBack }: { lineId: string; onBack: () => void }) {
  const now = useNow()
  const today = dayInfo(now.date, network.calendar)
  // horários ainda úteis (o normal e os temporários que não acabaram)
  const timetables = network.timetables.filter((t) => !t.to || t.to >= now.date)
  const [ttId, setTtId] = useState(today.timetable)
  const tt = timetables.find((t) => t.id === ttId) ?? timetableOn(network, now.date)
  const line = tt.linesById.get(lineId) ?? network.linesById.get(lineId)!
  const runsInTt = tt.linesById.has(lineId)

  const services = Object.keys(network.calendar.services).filter((s) => tripsOf(tt, s, lineId).length > 0)
  const [chosenService, setService] = useState<ServiceId>(today.service)
  const service = services.includes(chosenService) ? chosenService : services[0]
  const patterns = line.patterns.filter((p) => service && tripsOf(tt, service, lineId, p.id).length > 0)
  const [patternId, setPatternId] = useState<string | undefined>()
  const pattern = patterns.find((p) => p.id === patternId) ?? patterns[0]

  const trips = service && pattern ? tripsOf(tt, service, lineId, pattern.id).sort((a, b) => a.stopTimes[0].time - b.stopTimes[0].time) : []
  const runsToday = service === today.service && tt.id === today.timetable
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

      {timetables.length > 1 && (
        <div className="segmented segmented--stack" role="group" aria-label="Horário">
          {timetables.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === tt.id} onClick={() => setTtId(t.id)}>
              {timetableLabel(t)}
              {t.id === today.timetable && <span className="segmented__sub">em vigor hoje</span>}
            </button>
          ))}
        </div>
      )}

      {tt.pdf && (
        <a className="pdf-link" href={tt.pdf} target="_blank" rel="noopener noreferrer">
          Ver o PDF oficial do {timetableLabel(tt).replace(/^Horário/, 'horário')}
          <ExternalIcon />
        </a>
      )}

      {!runsInTt ? (
        <p className="hint">
          A {line.name} não circula durante o {timetableLabel(tt).replace(/^Horário/, 'horário')}.
        </p>
      ) : (
        <>
          {services.length > 1 && (
            <div className="segmented" role="group" aria-label="Tipo de dia">
              {services.map((s) => (
                <button key={s} type="button" aria-pressed={s === service} onClick={() => setService(s)}>
                  {network.calendar.services[s].label}
                </button>
              ))}
            </div>
          )}
          {services.length === 1 && (
            <p className="hint hint--small">Só tem serviço em: {network.calendar.services[service].label.toLowerCase()}.</p>
          )}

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
          {service !== today.service && (
            <p className="hint hint--small">Hoje é dia de horário de {today.serviceLabel.toLowerCase()}.</p>
          )}
        </>
      )}
    </div>
  )
}
