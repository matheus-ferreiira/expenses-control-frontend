import { describe, it, expect } from 'vitest'
import { isModuleEnabled, TOGGLEABLE_MODULES } from './modules'
import { GO_SHORTCUTS } from '@/composables/useKeyboardShortcut'

describe('module visibility', () => {
  it('hides notes, bookmarks, prices and habits for users who never chose', () => {
    for (const settings of [undefined, null, {}, { modules: {} }]) {
      expect(isModuleEnabled(settings, 'notes')).toBe(false)
      expect(isModuleEnabled(settings, 'bookmarks')).toBe(false)
      expect(isModuleEnabled(settings, 'prices')).toBe(false)
      expect(isModuleEnabled(settings, 'habits')).toBe(false)
      expect(isModuleEnabled(settings, 'tasks')).toBe(true)
      expect(isModuleEnabled(settings, 'calendar')).toBe(true)
      expect(isModuleEnabled(settings, 'purchases')).toBe(true)
    }
  })

  it('lets an explicit choice win over the default', () => {
    const settings = { modules: { habits: true, tasks: false } }
    expect(isModuleEnabled(settings, 'habits')).toBe(true)
    expect(isModuleEnabled(settings, 'tasks')).toBe(false)
    expect(isModuleEnabled(settings, 'notes')).toBe(false)
  })

  it('keeps unknown keys (old "vault", always-on modules) visible', () => {
    expect(isModuleEnabled({ modules: {} }, 'finance')).toBe(true)
    expect(isModuleEnabled({}, 'vault')).toBe(true)
  })

  it('no longer offers the vault module and has a "G" shortcut for every toggleable module', () => {
    expect(TOGGLEABLE_MODULES.map((m) => m.key)).not.toContain('vault')
    const shortcutModules = Object.values(GO_SHORTCUTS).map((s) => s.module)
    for (const m of TOGGLEABLE_MODULES) expect(shortcutModules).toContain(m.key)
  })
})
