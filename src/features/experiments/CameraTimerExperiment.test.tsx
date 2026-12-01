import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CameraTimerExperiment } from './CameraTimerExperiment'

const button = (name: string) => screen.getByRole('button', { name })

function advanceTime(milliseconds: number) {
  void act(() => {
    vi.advanceTimersByTime(milliseconds)
  })
}

describe('相机快门延时试验', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('锁定时指明要检查的物证线索', () => {
    render(
      <CameraTimerExperiment
        unlocked={false}
        recorded={false}
        onRecord={vi.fn()}
      />,
    )

    expect(screen.getByText(/延时标记和机身内的计时弹簧/)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '装回计时机构' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '记录试验观察' }),
    ).not.toBeInTheDocument()
  })

  it('只有即时和真实延时两项都完成才可记录', () => {
    const onRecord = vi.fn()
    render(
      <CameraTimerExperiment unlocked recorded={false} onRecord={onRecord} />,
    )

    expect(button('按下快门')).toBeDisabled()
    fireEvent.click(button('装回计时机构'))
    expect(screen.getByRole('radio', { name: '0 秒（即时）' })).toBeChecked()
    fireEvent.click(button('按下快门'))
    expect(screen.getByText('按下即触发')).toBeVisible()
    expect(button('记录试验观察')).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: '5 秒' }))
    fireEvent.click(button('按下快门'))
    expect(button('复位计时机构')).toBeDisabled()
    expect(screen.getByRole('radio', { name: '10 秒' })).toBeDisabled()
    advanceTime(4999)
    expect(screen.getByText('已按下快门，等待触发。')).toBeVisible()
    expect(button('记录试验观察')).toBeDisabled()
    expect(onRecord).not.toHaveBeenCalled()

    advanceTime(1)
    expect(screen.getByText('5 秒后触发')).toBeVisible()
    fireEvent.click(button('记录试验观察'))
    expect(onRecord).toHaveBeenCalledTimes(1)
  })

  it('取消和离开后清理倒计时，未完成的延时不计入观察', () => {
    const { unmount } = render(
      <CameraTimerExperiment unlocked recorded={false} onRecord={vi.fn()} />,
    )

    fireEvent.click(button('装回计时机构'))
    fireEvent.click(button('按下快门'))
    fireEvent.click(screen.getByRole('radio', { name: '10 秒' }))
    fireEvent.click(button('按下快门'))
    advanceTime(5000)
    fireEvent.click(button('取消本次试验'))
    advanceTime(10000)
    expect(screen.getByText('本次试验已取消。')).toBeVisible()
    expect(screen.getByText('待完成')).toBeVisible()
    expect(button('记录试验观察')).toBeDisabled()

    fireEvent.click(button('按下快门'))
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('已记录仍能只用键盘重做试验', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    const onRecord = vi.fn()
    render(<CameraTimerExperiment unlocked recorded onRecord={onRecord} />)

    await user.tab()
    expect(button('装回计时机构')).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.tab()
    expect(screen.getByRole('radio', { name: '0 秒（即时）' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '5 秒' })).toBeChecked()
    await user.keyboard('{ArrowLeft}')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByText('按下即触发')).toBeVisible()
    expect(screen.getByText('观察已写入证据档案，可以继续试验。')).toBeVisible()
    expect(onRecord).not.toHaveBeenCalled()
  })
})
