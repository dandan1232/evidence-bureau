import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import messages from '../../../public/cases/vanished-tenant/locales/zh-CN.json'
import { translate } from '../../cases/localization'
import { DeskReconstruction } from './DeskReconstruction'

const text = (key: string) => translate(messages, key)
const setup = (unlocked = true, recorded = false) => {
  const onRecord = vi.fn()
  render(<DeskReconstruction {...{ text, unlocked, recorded, onRecord }} />)
  return onRecord
}

afterEach(() => {
  vi.useRealTimers()
})

describe('北墙复原', () => {
  it('尚未发现桌腿磨痕与尺寸时不开放复原', () => {
    setup(false)
    expect(screen.getByText(text('scene.locked'))).toBeVisible()
    expect(screen.queryByRole('slider')).toBeNull()
  })

  it('俯视图降级也可操作，仅在开口刚好露全时归档', () => {
    const record = setup()
    const capture = (distance: number) => {
      fireEvent.change(screen.getByRole('slider'), {
        target: { value: distance },
      })
      fireEvent.click(screen.getByText('定格取证'))
    }
    capture(8)
    expect(screen.getByRole('status')).toHaveTextContent('整个开口')
    capture(67)
    expect(screen.getByRole('status')).toHaveTextContent('还有 1 厘米')
    capture(69)
    expect(screen.getByRole('status')).toHaveTextContent('往回推')
    expect(record).not.toHaveBeenCalled()
    capture(68)
    expect(record).toHaveBeenCalledOnce()
  })

  it('暂停和手动调整时停止播放，已完成的复勘不会重复写入', () => {
    vi.useFakeTimers()
    const record = setup(true, true)
    const slider = screen.getByRole('slider')
    fireEvent.click(screen.getByText('定格取证'))
    expect(record).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('继续复原'))
    act(() => {
      vi.advanceTimersByTime(500)
    })
    fireEvent.click(screen.getByText('暂停复原'))
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(slider).toHaveValue('73')
    fireEvent.click(screen.getByText('继续复原'))
    fireEvent.change(slider, { target: { value: 20 } })
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(slider).toHaveValue('20')
    expect(vi.getTimerCount()).toBe(0)
  })
})
