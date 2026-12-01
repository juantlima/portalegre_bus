import { describe, expect, it } from 'vitest'
import { dayInfo, easterSunday } from './calendar'
import { nowIn } from './dates'
import { hasDirectConnection, nextDepartures } from './departures'
import { network } from './network'
import { planJourneys } from './planner'
import { formatTime, parseTime } from './time'

const cal = network.calendar

describe('dados', () => {
  it('não têm erros', () => {
    expect(network.errors).toEqual([])
  })
})

describe('calendário', () => {
  it('calcula a Páscoa', () => {
    expect(easterSunday(2026)).toBe('2026-04-05')
    expect(easterSunday(2027)).toBe('2027-03-28')
  })
  it('usa horário de feriado e fim de semana', () => {
    expect(dayInfo('2026-12-01', cal)).toMatchObject({ service: 'fds', holiday: 'Restauração da Independência' })
    expect(dayInfo('2026-12-02', cal).service).toBe('uteis')
    expect(dayInfo('2026-12-05', cal).service).toBe('fds')
    expect(dayInfo('2026-05-23', cal).holiday).toBe('Feriado Municipal de Portalegre')
    expect(dayInfo('2026-06-04', cal).holiday).toBe('Corpo de Deus')
  })
  it('obtém a hora de Lisboa', () => {
    expect(nowIn('Europe/Lisbon', new Date('2026-07-01T22:30:00Z'))).toEqual({ date: '2026-07-01', minutes: 23 * 60 + 30 })
  })
})

describe('horas', () => {
  it('converte', () => {
    expect(parseTime('07:05')).toBe(425)
    expect(formatTime(425)).toBe('07:05')
    expect(formatTime(24 * 60 + 10)).toBe('00:10')
  })
})

describe('próximos autocarros', () => {
  it('encontra o próximo direto', () => {
    const [d] = nextDepartures(network, { from: 'rossio', to: 'hospital', date: '2026-12-02', minutes: parseTime('09:00') })
    expect(d.trip.line.id).toBe('1')
    expect(formatTime(d.departAt)).toBe('09:02')
    expect(formatTime(d.arriveAt!)).toBe('09:13')
  })
  it('respeita a direção', () => {
    const list = nextDepartures(network, { from: 'hospital', to: 'rossio', date: '2026-12-02', minutes: 0 })
    expect(list.every((d) => d.trip.headsign === 'Zona Industrial')).toBe(true)
  })
  it('passa para o dia seguinte quando acabam', () => {
    const [d] = nextDepartures(network, { from: 'rossio', to: 'hospital', date: '2026-12-02', minutes: parseTime('23:00') })
    expect(d.serviceDate).toBe('2026-12-03')
  })
  it('salta paragens onde a viagem não passa', () => {
    const list = nextDepartures(network, { from: 'se', date: '2026-12-02', minutes: parseTime('13:00'), limit: 2 })
    expect(list.map((d) => formatTime(d.departAt))).not.toContain('13:14')
  })
  it('deteta ligação direta', () => {
    expect(hasDirectConnection(network, 'rossio', 'hospital')).toBe(true)
    expect(hasDirectConnection(network, 'atalaiao', 'politecnico')).toBe(false)
  })
})

describe('planeador', () => {
  it('faz transbordos', () => {
    const [j] = planJourneys(network, { from: 'atalaiao', to: 'politecnico', date: '2026-12-02', minutes: parseTime('08:00') })
    expect(j.legs.map((l) => l.trip.line.id)).toEqual(['3', '1', '2'])
    expect(j.transfers).toBe(2)
    for (let i = 1; i < j.legs.length; i++) {
      expect(j.legs[i].dep - j.legs[i - 1].arr).toBeGreaterThanOrEqual(cal.minTransferMinutes)
      expect(j.legs[i].from).toBe(j.legs[i - 1].to)
    }
  })
  it('prefere a viagem direta', () => {
    const [j] = planJourneys(network, { from: 'terminal', to: 'hospital', date: '2026-12-02', minutes: parseTime('10:00') })
    expect(j.transfers).toBe(0)
  })
  it('devolve várias opções por ordem', () => {
    const list = planJourneys(network, { from: 'bonfim', to: 'hospital', date: '2026-12-02', minutes: parseTime('07:00'), count: 3 })
    expect(list).toHaveLength(3)
    expect(list[0].dep).toBeLessThan(list[1].dep)
  })
})
