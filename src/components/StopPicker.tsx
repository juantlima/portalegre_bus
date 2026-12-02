import { useEffect, useMemo, useRef, useState } from 'react'
import { network } from '../lib/network'
import type { StopId } from '../lib/types'
import { CloseIcon, SearchIcon } from './Icons'
import { LineBadge } from './LineBadge'

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

interface Props {
  label: string
  value: StopId | null
  onChange: (id: StopId | null) => void
  placeholder?: string
  /** texto da opção "nenhuma paragem" (ex.: "Qualquer destino"); sem isto a opção não aparece */
  emptyOption?: string
  exclude?: StopId | null
}

export function StopPicker({ label, value, onChange, placeholder = 'Escolher paragem', emptyOption, exclude }: Props) {
  const [open, setOpen] = useState(false)
  const stop = value ? network.stopsById.get(value) : null

  return (
    <>
      <button type="button" className="field" onClick={() => setOpen(true)}>
        <span className="field__label">{label}</span>
        <span className={stop ? 'field__value' : 'field__value field__value--empty'}>
          {stop?.name ?? (value === null && emptyOption ? emptyOption : placeholder)}
        </span>
      </button>
      {open && (
        <StopSheet
          title={label}
          current={value}
          exclude={exclude}
          emptyOption={emptyOption}
          onClose={() => setOpen(false)}
          onSelect={(id) => {
            onChange(id)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function StopSheet({
  title,
  current,
  exclude,
  emptyOption,
  onClose,
  onSelect,
}: {
  title: string
  current: StopId | null
  exclude?: StopId | null
  emptyOption?: string
  onClose: () => void
  onSelect: (id: StopId | null) => void
}) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
    }
  }, [onClose])

  const results = useMemo(() => {
    const q = normalize(query.trim())
    return network.stops.filter((s) => s.id !== exclude && (!q || normalize(s.name).includes(q)))
  }, [query, exclude])

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet__header">
        <div className="search">
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            placeholder="Procurar paragem…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            enterKeyHint="search"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results.length === 1) onSelect(results[0].id)
            }}
          />
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
          <CloseIcon />
        </button>
      </div>
      <ul className="sheet__list">
        {emptyOption && !query && (
          <li>
            <button type="button" className="stop-option" onClick={() => onSelect(null)} aria-current={current === null}>
              <span className="stop-option__name stop-option__name--muted">{emptyOption}</span>
            </button>
          </li>
        )}
        {results.map((s) => (
          <li key={s.id}>
            <button type="button" className="stop-option" onClick={() => onSelect(s.id)} aria-current={current === s.id}>
              <span className="stop-option__name">{s.name}</span>
              <span className="stop-option__lines">
                {(network.linesByStop.get(s.id) ?? []).map((l) => (
                  <LineBadge key={l.id} line={l} size="sm" />
                ))}
              </span>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="sheet__empty">Nenhuma paragem encontrada.</li>}
      </ul>
    </div>
  )
}
