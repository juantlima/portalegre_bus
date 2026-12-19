import { useEffect } from 'react'
import { ClockIcon, ExternalIcon, ListIcon, RouteIcon, TreeIcon } from './components/Icons'
import { useHashRoute, useNow, useStoredState } from './hooks'
import { network, specialTimetableNotice } from './lib/network'
import { seasonalTheme } from './lib/calendar'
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

/** Cor da barra do navegador no telemóvel durante cada tema (tem de bater com --topbar-bg no CSS). */
const THEME_COLORS: Record<string, { light: string; dark: string }> = {
  natal: { light: '#a3162b', dark: '#5e0f1c' },
}

/** Liga o tema da época (data-season no <html>) e acerta a cor da barra do navegador. */
function useSeasonTheme(season: string | null) {
  useEffect(() => {
    const root = document.documentElement
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
    const original = metas.map((m) => m.content)
    const colors = season ? THEME_COLORS[season] : undefined
    if (season) root.dataset.season = season
    if (colors) metas.forEach((m) => (m.content = m.media.includes('dark') ? colors.dark : colors.light))
    return () => {
      delete root.dataset.season
      metas.forEach((m, i) => (m.content = original[i]))
    }
  }, [season])
}

export default function App() {
  const [route, navigate] = useHashRoute()
  const tab = TABS.some((t) => t.id === route[0]) ? route[0] : 'agora'
  const [storedFrom, setFrom] = useStoredState<StopId | null>('pb:from', null)
  const [storedTo, setTo] = useStoredState<StopId | null>('pb:to', null)
  const from = validStop(storedFrom)
  const to = validStop(storedTo)
  const now = useNow()
  const special = specialTimetableNotice(network, now.date)
  const season = seasonalTheme(now.date, network.calendar)
  useSeasonTheme(season)

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__brand">
          <span className="logo" aria-hidden="true">
            {season === 'natal' ? <TreeIcon /> : 'P'}
          </span>
          <span>Urbanos de Portalegre</span>
        </div>
        <time className="topbar__clock" aria-label="Hora atual em Portalegre">
          {formatTime(now.minutes)}
        </time>
      </header>

      {special && (
        <div className="banner banner--period" role="note">
          {special.kind === 'current' ? (
            <p>
              <strong>{special.timetable.name} em vigor</strong> até {formatLongDate(special.timetable.to!)}. Depois volta
              o horário normal.
            </p>
          ) : (
            <p>
              <strong>Novo {special.timetable.name.replace(/^Horário/, 'horário')}</strong>: em vigor de{' '}
              {formatLongDate(special.timetable.from!)},{' '}
              a {formatLongDate(special.timetable.to!)}. As viagens para esses dias já usam este horário.
            </p>
          )}
          {special.timetable.pdf && (
            <a className="banner__link" href={special.timetable.pdf} target="_blank" rel="noopener noreferrer">
              Ver o horário oficial (PDF)
              <ExternalIcon />
            </a>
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
