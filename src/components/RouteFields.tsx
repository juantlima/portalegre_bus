import type { StopId } from '../lib/types'
import { SwapIcon } from './Icons'
import { StopPicker } from './StopPicker'

interface Props {
  from: StopId | null
  to: StopId | null
  onFrom: (id: StopId | null) => void
  onTo: (id: StopId | null) => void
  toOptional?: boolean
}

export function RouteFields({ from, to, onFrom, onTo, toOptional }: Props) {
  return (
    <div className="route-fields card">
      <div className="route-fields__dots" aria-hidden="true">
        <span className="dot dot--from" />
        <span className="route-fields__rail" />
        <span className="dot dot--to" />
      </div>
      <div className="route-fields__inputs">
        <StopPicker label="De" value={from} onChange={onFrom} placeholder="Onde estás?" exclude={to} />
        <StopPicker
          label="Para"
          value={to}
          onChange={onTo}
          placeholder="Para onde vais?"
          emptyOption={toOptional ? 'Qualquer destino' : undefined}
          exclude={from}
        />
      </div>
      <button
        type="button"
        className="icon-btn route-fields__swap"
        aria-label="Trocar origem e destino"
        disabled={!from && !to}
        onClick={() => {
          onFrom(to)
          onTo(from)
        }}
      >
        <SwapIcon />
      </button>
    </div>
  )
}
