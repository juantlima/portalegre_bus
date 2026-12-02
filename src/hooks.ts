import { useCallback, useEffect, useState } from 'react'
import { nowIn } from './lib/dates'
import { network } from './lib/network'

/** Data/hora atual em Portalegre, atualizada a cada 15 s e ao voltar à app. */
export function useNow(intervalMs = 15_000) {
  const read = () => nowIn(network.calendar.timezone)
  const [now, setNow] = useState(read)
  useEffect(() => {
    const tick = () =>
      setNow((prev) => {
        const next = read()
        return next.date === prev.date && next.minutes === prev.minutes ? prev : next
      })
    const id = window.setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs])
  return now
}

/** Rota simples baseada no "#" do endereço (funciona em qualquer alojamento estático). */
export function useHashRoute(): [string[], (path: string) => void] {
  const parse = () =>
    window.location.hash
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent)
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const onChange = () => {
      setRoute(parse())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const navigate = useCallback((path: string) => {
    window.location.hash = `#/${path}`
  }, [])
  return [route, navigate]
}

/** Estado guardado no próprio telemóvel (se o navegador o permitir). */
export function useStoredState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (v: T) => {
      setValue(v)
      try {
        window.localStorage.setItem(key, JSON.stringify(v))
      } catch {
        /* sem armazenamento: fica só em memória */
      }
    },
    [key],
  )
  return [value, set]
}
