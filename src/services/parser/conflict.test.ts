import { describe, expect, it } from 'vitest'
import { presetTranscript, type PresetId } from '../../data/presets'
import { findAmountConflict } from './heuristic'

describe('findAmountConflict', () => {
  it('treats ordinary haggling that ends in one agreed amount as no conflict', () => {
    for (const preset of ['painting', 'cook', 'carpentry'] as PresetId[])
      for (const language of ['hinglish', 'hindi', 'english'] as const) {
        expect(findAmountConflict(presetTranscript(preset, language), language), `${preset}/${language}`).toBeNull()
      }
  })

  it('flags two different amounts that were each agreed', () => {
    const conflict = findAmountConflict('Roz ka 800 rupaye pakka. Theek hai. Baad mein bola nahi, 900 rupaye roz pakka.', 'hinglish')
    expect(conflict?.map((o) => o.value)).toEqual([800, 900])
    expect(conflict?.[1].quote).toContain('900')
  })

  it('flags several amounts when none was agreed', () => {
    expect(findAmountConflict('Roz ka 500 rupaye doge ya 600 rupaye?', 'hinglish')?.map((o) => o.value)).toEqual([500, 600])
  })

  it('ignores a single amount', () => {
    expect(findAmountConflict('Mahine ka 5000 rupaye pakka.', 'hinglish')).toBeNull()
  })
})
