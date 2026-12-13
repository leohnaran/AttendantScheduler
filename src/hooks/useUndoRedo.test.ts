// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useUndoRedo } from './useUndoRedo';

describe('useUndoRedo', () => {
  it('initializes with the provided state and disabled undo/redo flags', () => {
    const { result } = renderHook(() => useUndoRedo({ count: 0 }));

    expect(result.current.state).toEqual({ count: 0 });
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it('pushes new states to history and supports undo and redo', () => {
    const { result } = renderHook(() => useUndoRedo('initial'));

    act(() => {
      result.current.setState('second');
    });
    expect(result.current.state).toBe('second');
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);

    act(() => {
      result.current.setState('third');
    });
    expect(result.current.state).toBe('third');

    act(() => {
      result.current.undo();
    });
    expect(result.current.state).toBe('second');
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(result.current.state).toBe('initial');
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);

    // Boundary undo should be a no-op
    act(() => {
      result.current.undo();
    });
    expect(result.current.state).toBe('initial');

    act(() => {
      result.current.redo();
    });
    expect(result.current.state).toBe('second');

    act(() => {
      result.current.redo();
    });
    expect(result.current.state).toBe('third');
    expect(result.current.canRedo).toBe(false);

    // Boundary redo should be a no-op
    act(() => {
      result.current.redo();
    });
    expect(result.current.state).toBe('third');
  });

  it('clears the redo stack when a new edit is made after undo', () => {
    const { result } = renderHook(() => useUndoRedo(1));

    act(() => {
      result.current.setState(2);
    });
    act(() => {
      result.current.setState(3);
    });
    act(() => {
      result.current.undo();
    });
    expect(result.current.state).toBe(2);
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.setState(99);
    });
    expect(result.current.state).toBe(99);
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);

    act(() => {
      result.current.undo();
    });
    expect(result.current.state).toBe(2);
  });

  it('enforces the 50-entry history limit', () => {
    const { result } = renderHook(() => useUndoRedo(0));

    for (let i = 1; i <= 60; i++) {
      act(() => {
        result.current.setState(i);
      });
    }

    expect(result.current.state).toBe(60);

    let undoCount = 0;
    while (result.current.canUndo) {
      act(() => {
        result.current.undo();
      });
      undoCount++;
    }

    // 50 total entries in history means 49 undo steps from index 49 down to 0
    expect(undoCount).toBe(49);
    expect(result.current.state).toBe(11);
  });

  it('resets history cleanly with resetHistory', () => {
    const { result } = renderHook(() => useUndoRedo('a'));

    act(() => {
      result.current.setState('b');
    });
    act(() => {
      result.current.setState('c');
    });
    expect(result.current.canUndo).toBe(true);

    act(() => {
      result.current.resetHistory('fresh');
    });
    expect(result.current.state).toBe('fresh');
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });
});
