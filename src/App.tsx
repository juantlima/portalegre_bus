import { ClockIcon, ListIcon, RouteIcon } from './components/Icons'
import { useHashRoute, useNow, useStoredState } from './hooks'
import { network, specialTimetableNotice, timetableLabel } from './lib/network'
import { formatLongDate } from './lib/dates'
import { formatTime } from './lib/time'
import type { StopId } from './lib/types'
import { LinesView } from './views/LinesView'
import { NowView } from './views/NowView'
import { PlanView } from './views/PlanView'

const TABS = [
  { id: 'agora', label: 'Agora', Icon: ClockIcon },
  { id: 'planear', label: 'Planear', Icon: RouteIcon },
  { id: 'linhas', label: 'Carreiras', Icon: ListIcon },
] as const

const validStop = (id: StopId | null) => (id && network.stopsById.has(id) ? id : null)

export default function App() {
  const [route, navigate] = useHashRoute()
  const tab = TABS.some((t) => t.id === route[0]) ? route[0] : 'agora'
  const [storedFrom, setFrom] = useStoredState<StopId | null>('pb:from', null)
  const [storedTo, setTo] = useStoredState<StopId | null>('pb:to', null)
  const from = validStop(storedFrom)
  const to = validStop(storedTo)
  const now = useNow()
  const special = specialTimetableNotice(network, now.date)

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__brand">
          <span className="logo" aria-hidden="true">P</span>
          <span>Urbanos de Portalegre</span>
        </div>
        <time className="topbar__clock" aria-label="Hora atual em Portalegre">
          {formatTime(now.minutes)}
        </time>
      </header>

      {special && (
        <div className="banner banner--period">
          {special.kind === 'current' ? (
            <>
              Em vigor: <strong>{timetableLabel(special.timetable)}</strong>. Depois volta o horário normal.
            </>
          ) : (
            <>
              A partir de {formatLongDate(special.timetable.from!)}: <strong>{timetableLabel(special.timetable)}</strong>. As
              viagens para esses dias já usam esse horário.
            </>
          )}
        </div>
      )}
      {network.calendar.notice && <div className="banner">{network.calendar.notice}</div>}
      {import.meta.env.DEV && network.errors.length > 0 && (
        <div className="banner banner--error">
          <strong>Erros nos dados:</strong>
          <ul>
            {network.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <main>
        {tab === 'agora' && <NowView from={from} to={to} onFrom={setFrom} onTo={setTo} onPlan={() => navigate('planear')} />}
        {tab === 'planear' && <PlanView from={from} to={to} onFrom={setFrom} onTo={setTo} />}
        {tab === 'linhas' && <LinesView lineId={route[1]} onOpen={(id) => navigate(id ? `linhas/${id}` : 'linhas')} />}
      </main>

      <nav className="tabbar" aria-label="Secções">
        {TABS.map(({ id, label, Icon }) => (
          <a key={id} href={`#/${id}`} className="tabbar__item" aria-current={tab === id ? 'page' : undefined}>
            <Icon />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </div>
  )
}
