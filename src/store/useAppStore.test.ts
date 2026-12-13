import { describe, it, expect, beforeEach, vi } from 'vitest'

const memoryStorage = new Map<string, string>()

vi.mock('localforage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => memoryStorage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      memoryStorage.set(key, value)
      return value
    }),
    removeItem: vi.fn(async (key: string) => {
      memoryStorage.delete(key)
    }),
    clear: vi.fn(async () => {
      memoryStorage.clear()
    }),
  },
}))

import { useAppStore } from './useAppStore'
import { DEFAULT_AREAS, DEFAULT_POSITIONS, DEFAULT_SHIFTS } from '../utils/constants'
import { Person } from '../types/models'

describe('useAppStore', () => {
  beforeEach(() => {
    memoryStorage.clear()
    useAppStore.getState().clearStore()
  })

  it('initializes with default configuration and empty history', () => {
    const state = useAppStore.getState()
    expect(state.areas.length).toBe(DEFAULT_AREAS.length)
    expect(state.shifts.length).toBe(DEFAULT_SHIFTS.length)
    expect(state.positions.length).toBe(DEFAULT_POSITIONS.length)
    expect(state.assignments).toEqual({})
    expect(state.past).toEqual([])
    expect(state.future).toEqual([])
    expect(state.blueprints.length).toBeGreaterThanOrEqual(1)
  })

  it('updates state and records undo history while clearing redo history', () => {
    const person: Person = { id: 101, name: 'John Doe', role: 'Elder', caps: ['lobby'] }
    useAppStore.getState().updateState({ personnel: [person] })

    let state = useAppStore.getState()
    expect(state.personnel).toEqual([person])
    expect(state.past.length).toBe(1)
    expect(state.future.length).toBe(0)
    expect(state.lastUpdated).toBeGreaterThan(0)

    useAppStore.getState().updateState({
      assignments: { pos1_s1: { id: 101, isAuto: false } },
    })

    state = useAppStore.getState()
    expect(state.assignments).toEqual({ pos1_s1: { id: 101, isAuto: false } })
    expect(state.past.length).toBe(2)
  })

  it('supports undo and redo round-trips cleanly', () => {
    const p1: Person = { id: 1, name: 'Alice', role: 'MS' }
    const p2: Person = { id: 2, name: 'Bob', role: 'Elder' }

    useAppStore.getState().updateState({ personnel: [p1] })
    useAppStore.getState().updateState({ personnel: [p1, p2] })

    expect(useAppStore.getState().personnel.map((p) => p.id)).toEqual([1, 2])

    useAppStore.getState().undo()
    expect(useAppStore.getState().personnel.map((p) => p.id)).toEqual([1])
    expect(useAppStore.getState().future.length).toBe(1)

    useAppStore.getState().redo()
    expect(useAppStore.getState().personnel.map((p) => p.id)).toEqual([1, 2])
    expect(useAppStore.getState().future.length).toBe(0)
  })

  it('no-ops undo/redo when history stacks are empty', () => {
    const before = useAppStore.getState()
    useAppStore.getState().undo()
    useAppStore.getState().redo()
    const after = useAppStore.getState()
    expect(after.personnel).toEqual(before.personnel)
    expect(after.past).toEqual([])
    expect(after.future).toEqual([])
  })

  it('caps undo history at 50 entries', () => {
    for (let i = 1; i <= 55; i++) {
      useAppStore.getState().updateState({
        personnel: [{ id: i, name: `Brother ${i}` }],
      })
    }
    expect(useAppStore.getState().past.length).toBe(50)
  })

  it('resetHistory replaces state and clears past/future', () => {
    useAppStore.getState().updateState({
      personnel: [{ id: 1, name: 'Temp' }],
    })
    expect(useAppStore.getState().past.length).toBe(1)

    const current = useAppStore.getState()
    useAppStore.getState().resetHistory({
      ...current,
      personnel: [{ id: 42, name: 'Restored Brother', caps: ['auditorium'] }],
      assignments: { p1: { id: 42, isAuto: false } },
    })

    const next = useAppStore.getState()
    expect(next.personnel).toEqual([{ id: 42, name: 'Restored Brother', caps: ['auditorium'] }])
    expect(next.assignments).toEqual({ p1: { id: 42, isAuto: false } })
    expect(next.past).toEqual([])
    expect(next.future).toEqual([])
  })

  it('clearStore resets back to defaults', () => {
    useAppStore.getState().updateState({
      personnel: [{ id: 99, name: 'Custom' }],
      assignments: { p1: { id: 99, isAuto: true } },
    })

    useAppStore.getState().clearStore()

    const state = useAppStore.getState()
    expect(state.assignments).toEqual({})
    expect(state.past).toEqual([])
    expect(state.future).toEqual([])
    expect(state.areas.length).toBe(DEFAULT_AREAS.length)
  })
})
