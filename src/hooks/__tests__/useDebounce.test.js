import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDebounce } from '../useDebounce';

describe('useDebounce custom hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('delays updating debounced value until delay elapses', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 're', delay: 200 } }
    );

    expect(result.current).toBe('re');

    rerender({ value: 'react', delay: 200 });
    expect(result.current).toBe('re');

    act(() => {
      vi.advanceTimersByTime(199);
    });
    expect(result.current).toBe('re');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('react');
  });
});
