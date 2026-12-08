import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FramedScrollProvider, useFramedScroll } from '@/ui/space/FramedScroll'

describe('FramedScroll', () => {
  it('keeps a scroll with the space the frame showed', () => {
    const { result } = renderHook(() => useFramedScroll(), {
      wrapper: FramedScrollProvider
    })

    act(() => {
      result.current.report('tasks', 'a1', true)
    })
    expect(result.current.scrolled('tasks', 'a1')).toBe(true)
    expect(result.current.scrolled('tasks', 'b2')).toBe(false)
    expect(result.current.scrolled('chat', 'a1')).toBe(false)

    act(() => {
      result.current.report('tasks', 'b2', false)
    })
    expect(result.current.scrolled('tasks', 'a1')).toBe(false)
  })
})
