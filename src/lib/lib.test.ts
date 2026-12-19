import { describe, expect, it } from 'vitest'
import { dayInfo, easterSunday, seasonalTheme } from './calendar'
import { nowIn } from './dates'
import { hasDirectConnection, nextDepartures } from './departures'
import { network } from './network'
import { planJourneys } from './planner'
import { formatTime, parseTime } from './time'

const cal = network.calendar
const at = (t: string) => parseTime(t)
const WED = '2026-12-02'
const SAT = '2026-12-05'
const SUN = '2026-12-06'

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
  it('escolhe o tipo de dia', () => {
    expect(dayInfo('2026-12-01', cal)).toMatchObject({ service: 'dom', holiday: 'Restauração da Independência' })
    expect(dayInfo(WED, cal).service).toBe('uteis')
    expect(dayInfo(SAT, cal).service).toBe('sab')
    expect(dayInfo(SUN, cal).service).toBe('dom')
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
  it('encontra o próximo direto (Carreira 2, dia útil)', () => {
    const [d, d2] = nextDepartures(network, { from: 'atalaiao', to: 'campus-ipp', date: WED, minutes: at('08:50') })
    expect(d.trip.line.id).toBe('2')
    expect([formatTime(d.departAt), formatTime(d.arriveAt!)]).toEqual(['09:00', '09:20'])
    expect(formatTime(d2.departAt)).toBe('09:15')
  })
  it('o Campus IPP só tem serviço ao sábado no fim de semana', () => {
    const [sab] = nextDepartures(network, { from: 'atalaiao', to: 'campus-ipp', date: SAT, minutes: at('08:00') })
    expect([formatTime(sab.departAt), formatTime(sab.arriveAt!)]).toEqual(['09:00', '09:16'])
    const [dom] = nextDepartures(network, { from: 'atalaiao', to: 'campus-ipp', date: SUN, minutes: at('08:00') })
    expect(dom.serviceDate).toBe('2026-12-07')
    // ao domingo a Carreira 2 termina na Zona Industrial
    const [zi] = nextDepartures(network, { from: 'atalaiao', to: 'zona-industrial', date: SUN, minutes: at('08:00') })
    expect(zi.trip.headsign).toBe('Zona Industrial')
  })
  it('o destino é a última paragem onde a viagem passa', () => {
    const list = nextDepartures(network, { from: 'atalaiao', date: WED, minutes: at('22:40'), limit: 1 })
    expect(formatTime(list[0].departAt)).toBe('22:45')
    expect(list[0].trip.headsign).toBe('Oficinas Municipais')
  })
  it('em carreiras circulares escolhe a passagem mais curta', () => {
    const list = nextDepartures(network, { from: 'navio', to: 'tarro', date: WED, minutes: at('06:30') })
    const c13 = list.find((d) => d.trip.line.id === '13')!
    expect([formatTime(c13.departAt), formatTime(c13.arriveAt!)]).toEqual(['06:53', '06:55'])
  })
  it('mostra as partidas da Linha Azul no Hospital', () => {
    const list = nextDepartures(network, { from: 'hospital', date: WED, minutes: at('08:00'), limit: 2 })
    expect(list.map((d) => formatTime(d.departAt))).toEqual(['08:30', '08:50'])
  })
  it('passa para o dia seguinte quando acabam', () => {
    const [d] = nextDepartures(network, { from: 'atalaiao', to: 'campus-ipp', date: WED, minutes: at('23:00') })
    expect(d.serviceDate).toBe('2026-12-03')
  })
  it('deteta ligação direta', () => {
    expect(hasDirectConnection(network, 'atalaiao', 'campus-ipp')).toBe(true)
    expect(hasDirectConnection(network, 'esc-sao-lourenco', 'campus-ipp')).toBe(false)
  })
})

describe('planeador', () => {
  it('faz transbordos', () => {
    const [j] = planJourneys(network, { from: 'rossio', to: 'campus-ipp', date: WED, minutes: at('09:00') })
    expect(j.transfers).toBeGreaterThan(0)
    for (let i = 1; i < j.legs.length; i++) {
      expect(j.legs[i].dep - j.legs[i - 1].arr).toBeGreaterThanOrEqual(cal.minTransferMinutes)
      expect(j.legs[i].from).toBe(j.legs[i - 1].to)
    }
    expect(j.legs[0].from).toBe('rossio')
    expect(j.legs.at(-1)!.to).toBe('campus-ipp')
  })
  it('prefere a viagem direta', () => {
    const [j] = planJourneys(network, { from: 'atalaiao', to: 'campus-ipp', date: WED, minutes: at('09:00') })
    expect(j.transfers).toBe(0)
    expect(formatTime(j.dep)).toBe('09:00')
  })
  it('devolve várias opções por ordem', () => {
    const list = planJourneys(network, { from: 'tarro', to: 'zona-industrial', date: WED, minutes: at('07:00'), count: 3 })
    expect(list).toHaveLength(3)
    expect(list[0].dep).toBeLessThan(list[1].dep)
  })
})

describe('carreiras sem horas por paragem', () => {
  it('sabe que o Hospital só se alcança pela Linha Azul', async () => {
    const { canReach, untimedRoutesAt } = await import('./routes')
    expect(canReach(network, 'atalaiao', 'hospital')).toBe(false)
    expect(canReach(network, 'atalaiao', 'rossio')).toBe(true)
    expect(untimedRoutesAt(network, 'hospital').map((r) => r.line.id)).toEqual(['Azul'])
    expect(untimedRoutesAt(network, 'rossio').map((r) => r.origin)).toEqual(['hospital'])
  })
})

describe('ir e vir do Hospital (Linha Azul)', () => {
  it('manda esperar na paragem do percurso a que se chega mais cedo', async () => {
    const { planToUntimed } = await import('./untimed')
    const plan = planToUntimed(network, 'atalaiao', 'hospital', WED, at('09:40'))!
    expect(plan.dayOffset).toBe(0)
    expect(plan.route.pattern.via).toContain(plan.waitAt)
    expect(plan.journey!.legs[0].from).toBe('atalaiao')
    expect(plan.journey!.legs.at(-1)!.to).toBe(plan.waitAt)
    expect(plan.nextDeparture).toBeGreaterThanOrEqual(plan.readyAt)
  })
  it('passa para o dia seguinte depois da última Linha Azul', async () => {
    const { planToUntimed } = await import('./untimed')
    const plan = planToUntimed(network, 'atalaiao', 'hospital', WED, at('17:30'))!
    expect(plan.date).toBe('2026-12-03')
    expect(formatTime(plan.nextDeparture)).toBe('08:30')
    // não manda apanhar o das 05:15 para esperar 3 horas
    expect(plan.journey!.dep).toBeGreaterThan(at('07:00'))
    expect(plan.journey!.arr).toBeLessThanOrEqual(at('08:30'))
  })
  it('ao fim de semana passa para segunda-feira (a Linha Azul só anda nos dias úteis)', async () => {
    const { planToUntimed } = await import('./untimed')
    expect(planToUntimed(network, 'atalaiao', 'hospital', SAT, at('10:00'))!.date).toBe('2026-12-07')
  })
  it('se já se está numa paragem do percurso, espera-se lá', async () => {
    const { planToUntimed } = await import('./untimed')
    const plan = planToUntimed(network, 'rossio', 'hospital', WED, at('10:00'))!
    expect(plan.journey).toBeNull()
    expect(formatTime(plan.nextDeparture)).toBe('10:30')
  })
  it('a partir do Hospital apanha a próxima Linha Azul e continua', async () => {
    const { planFromUntimed } = await import('./untimed')
    const plan = planFromUntimed(network, 'hospital', 'campus-ipp', WED, at('10:00'))!
    expect(formatTime(plan.departure)).toBe('10:30')
    expect(plan.journey!.legs.at(-1)!.to).toBe('campus-ipp')
    expect(plan.journey!.dep).toBeGreaterThanOrEqual(plan.departure)
  })
})

describe('sem esperas desnecessárias', () => {
  it('não manda passar a noite num transbordo', () => {
    const [j] = planJourneys(network, { from: 'av-industrias', to: 'esc-sao-lourenco', date: WED, minutes: at('12:00') })
    expect(formatTime(j.dep)).toBe('06:16')
    expect(j.dep).toBeGreaterThan(24 * 60)
  })
})

describe('espera máxima no transbordo', () => {
  it('não sugere esperar a noite numa paragem', () => {
    const list = planJourneys(network, { from: 'campus-ipp', to: 'esc-sao-lourenco', date: WED, minutes: at('09:00') })
    for (const j of list)
      for (let i = 1; i < j.legs.length; i++) expect(j.legs[i].dep - j.legs[i - 1].arr).toBeLessThanOrEqual(180)
  })
})

describe('horário de Natal (21/12/2026 a 03/01/2027)', () => {
  it('escolhe o horário pela data', () => {
    expect(dayInfo('2026-12-20', cal).timetable).toBe('normal')
    expect(dayInfo('2026-12-21', cal)).toMatchObject({ timetable: 'natal-2026', specialTimetable: 'Horário de Natal' })
    expect(dayInfo('2027-01-03', cal).timetable).toBe('natal-2026')
    expect(dayInfo('2027-01-04', cal)).toMatchObject({ timetable: 'normal', specialTimetable: null })
  })
  it('a Carreira 4 não circula nas férias', () => {
    const line4 = (d: string) =>
      nextDepartures(network, { from: 'rib-baco', date: d, minutes: at('07:00'), limit: 20, lookaheadDays: 0 }).filter(
        (x) => x.trip.line.id === '4' && x.serviceDate === d,
      )
    expect(line4('2026-12-18')).toHaveLength(1)
    expect(line4('2026-12-22')).toHaveLength(0)
    expect(line4('2027-01-04')).toHaveLength(1)
  })
  it('a Carreira 2 não tem a viagem das 09:00 nas férias', () => {
    const first = (d: string) => nextDepartures(network, { from: 'atalaiao', to: 'campus-ipp', date: d, minutes: at('08:50') })[0]
    expect(formatTime(first('2026-12-18').departAt)).toBe('09:00')
    expect(formatTime(first('2026-12-22').departAt)).toBe('09:15')
    expect(formatTime(first('2027-01-04').departAt)).toBe('09:00')
  })
  it('no último dia passa para o horário normal no dia seguinte', () => {
    const [d] = nextDepartures(network, { from: 'atalaiao', to: 'campus-ipp', date: '2027-01-03', minutes: at('23:00') })
    expect(d.serviceDate).toBe('2027-01-04')
    expect([d.trip.line.id, formatTime(d.departAt)]).toEqual(['2A', '07:15'])
  })
  it('sem a viagem escolar, a Escola de São Lourenço não tem autocarros', () => {
    const list = nextDepartures(network, { from: 'assentos', to: 'esc-sao-lourenco', date: '2026-12-22', minutes: 0, lookaheadDays: 0 })
    expect(list.filter((x) => x.serviceDate === '2026-12-22')).toHaveLength(0)
  })
  it('o planeador usa o horário de Natal', () => {
    const [j] = planJourneys(network, { from: 'rossio', to: 'campus-ipp', date: '2026-12-22', minutes: at('09:00') })
    expect(j.legs.every((l) => l.trip.id.length > 0)).toBe(true)
    expect(j.dep).toBeGreaterThanOrEqual(at('09:00'))
  })
})

describe('tema da época', () => {
  it('Natal de 1 de dezembro a 6 de janeiro, todos os anos', () => {
    expect(seasonalTheme('2026-11-30', cal)).toBeNull()
    expect(seasonalTheme('2026-12-01', cal)).toBe('natal')
    expect(seasonalTheme('2026-12-19', cal)).toBe('natal')
    expect(seasonalTheme('2027-01-06', cal)).toBe('natal')
    expect(seasonalTheme('2027-01-07', cal)).toBeNull()
    expect(seasonalTheme('2030-12-25', cal)).toBe('natal')
  })

  it('o horário de Natal tem o link para o PDF da Câmara', () => {
    const natal = network.timetables.find((t) => t.id === 'natal-2026')
    expect(natal?.pdf).toMatch(/^https:\/\/www\.cm-portalegre\.pt\/.+\.pdf$/)
  })
})

describe('tolerâncias de ponto de 2026', () => {
  it('24 e 31 de dezembro usam o horário de fim de semana', () => {
    for (const date of ['2026-12-24', '2026-12-31']) {
      const info = dayInfo(date, cal)
      expect(info.service).toBe('dom')
      expect(info.note).toBe('tolerância de ponto')
      expect(info.timetable).toBe('natal-2026')
    }
    expect(dayInfo('2026-12-23', cal).service).toBe('uteis')
  })
})
