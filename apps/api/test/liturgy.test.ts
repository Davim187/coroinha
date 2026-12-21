import { easterSunday, adventStart, liturgicalDay, liturgicalYear, liturgyOf, recurringDates } from '@coroinha/contracts'
import { describe, expect, it } from 'vitest'

const color = (date: string) => liturgicalDay(date).color
const title = (date: string) => liturgicalDay(date).title

describe('calendário litúrgico', () => {
  it('acha a Páscoa e o início do Advento', () => {
    expect(['2024', '2025', '2026', '2027', '2038'].map((year) => easterSunday(Number(year)))).toEqual([
      '2024-03-31',
      '2025-04-20',
      '2026-04-05',
      '2027-03-28',
      '2038-04-25',
    ])
    expect([2023, 2025, 2026, 2027].map(adventStart)).toEqual(['2023-12-03', '2025-11-30', '2026-11-29', '2027-11-28'])
  })

  it('nomeia as semanas e pinta cada tempo', () => {
    expect(liturgicalDay('2026-12-21')).toMatchObject({ season: 'ADVENT', color: 'ROXO', title: '4ª semana do Advento', feast: false })
    expect(liturgicalDay('2026-12-20').title).toBe('4º Domingo do Advento')
    expect(liturgicalDay('2026-12-13')).toMatchObject({ color: 'ROSA', title: '3º Domingo do Advento' })
    expect(title('2027-01-10')).toBe('Batismo do Senhor')
    expect(liturgicalDay('2027-01-11')).toMatchObject({ season: 'ORDINARY', color: 'VERDE', title: '1ª semana do Tempo Comum' })
    expect(title('2027-01-17')).toBe('2º Domingo do Tempo Comum')
    expect(liturgicalDay('2027-02-10')).toMatchObject({ season: 'LENT', color: 'ROXO', title: 'Quarta-feira de Cinzas' })
    expect(liturgicalDay('2027-03-07')).toMatchObject({ color: 'ROSA', title: '4º Domingo da Quaresma' })
    expect(title('2026-11-22')).toBe('Cristo Rei do Universo')
    expect(title('2026-11-23')).toBe('34ª semana do Tempo Comum')
    expect(title('2026-06-14')).toBe('11º Domingo do Tempo Comum')
  })

  it('segue as datas próprias do Brasil', () => {
    expect(title('2026-05-17')).toBe('Ascensão do Senhor')
    expect(title('2026-06-04')).toBe('Corpus Christi')
    expect(liturgicalDay('2026-06-28')).toMatchObject({ color: 'VERMELHO', title: 'São Pedro e São Paulo' })
    expect(title('2026-08-16')).toBe('Assunção de Nossa Senhora')
    expect(title('2026-10-12')).toBe('Nossa Senhora Aparecida')
    expect(title('2025-11-01')).toBe('Todos os Santos')
    expect(title('2025-11-02')).toBe('Fiéis Defuntos')
    expect(title('2026-11-01')).toBe('Todos os Santos')
  })

  it('tira São José e a Anunciação da Semana Santa', () => {
    // Em 2024 a Anunciação caiu na Semana Santa e foi para 8 de abril.
    expect(title('2024-03-25')).toBe('Semana Santa')
    expect(title('2024-04-08')).toBe('Anunciação do Senhor')
    expect(color('2024-03-24')).toBe('VERMELHO')
    expect(color('2024-03-29')).toBe('VERMELHO')
  })

  it('usa a cor do dia seguinte nas missas de véspera', () => {
    expect(liturgyOf('2026-12-24', '20:00')).toMatchObject({ color: 'BRANCO', title: 'Natal do Senhor' })
    expect(liturgyOf('2026-12-24', '07:00').color).toBe('ROXO')
    expect(liturgyOf('2026-12-12', '19:00')).toMatchObject({ color: 'ROSA', title: '3º Domingo do Advento' })
    expect(liturgyOf('2027-03-27', '20:00').title).toBe('Páscoa da Ressurreição')
    expect(liturgyOf('2026-06-03', '19:30').title).toBe('Corpus Christi')
    expect(liturgyOf('2026-06-02', '19:30').color).toBe('VERDE')
    expect(liturgyOf('2026-11-01', '19:00').title).toBe('Todos os Santos')
  })

  it('cobre o ano inteiro sem buracos', () => {
    const { segments, year, index, next } = liturgicalYear('2026-12-21')
    expect(year).toBe(2027)
    expect(index).toBe(0)
    expect(next).toMatchObject({ season: 'CHRISTMAS', inDays: 4 })
    expect(segments.map((item) => item.season)).toEqual(['ADVENT', 'CHRISTMAS', 'ORDINARY', 'LENT', 'EASTER', 'ORDINARY'])
    for (let value = new Date('2020-01-01T00:00:00Z'); value.getUTCFullYear() < 2045; value.setUTCDate(value.getUTCDate() + 1)) {
      const day = value.toISOString().slice(0, 10)
      const found = liturgicalYear(day)
      expect(found.index, day).toBeGreaterThanOrEqual(0)
      expect(liturgicalDay(day).title, day).toMatch(/^(?!.*(NaN|undefined|\.\d))/)
    }
  })
})

describe('missas repetidas', () => {
  it('lista os dias da semana do período', () => {
    expect(recurringDates({ from: '2027-01-01', to: '2027-01-31', weekdays: [0] })).toEqual([
      '2027-01-03',
      '2027-01-10',
      '2027-01-17',
      '2027-01-24',
      '2027-01-31',
    ])
    expect(recurringDates({ from: '2027-01-01', to: '2027-03-31', weekdays: [5], week: '1' })).toEqual(['2027-01-01', '2027-02-05', '2027-03-05'])
    expect(recurringDates({ from: '2027-01-01', to: '2027-02-28', weekdays: [6], week: 'LAST' })).toEqual(['2027-01-30', '2027-02-27'])
    expect(recurringDates({ from: '2027-01-01', to: '2028-12-31', weekdays: [0, 6] })).toHaveLength(60)
    expect(recurringDates({ from: '2027-01-01', to: '2027-01-31', weekdays: [] })).toEqual([])
  })
})
