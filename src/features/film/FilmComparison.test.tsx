import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { FilmComparison } from './FilmComparison'

function moveSlider(value: number) {
  fireEvent.change(screen.getByRole('slider'), { target: { value } })
}

describe('底片比对', () => {
  it('对齐插座并滑过桌脚后才能举证，答错后可重试', async () => {
    const user = userEvent.setup()
    const onRecreate = vi.fn()
    render(<FilmComparison recorded={false} onRecreate={onRecreate} />)
    const align = screen.getByRole('button', { name: '确认对齐' })
    expect(align).toBeDisabled()
    moveSlider(95)
    expect(screen.getByRole('status')).toHaveTextContent('向左移动')
    moveSlider(49)
    await user.click(align)
    expect(screen.getByRole('slider', { name: '底片分割线' })).toHaveFocus()
    expect(screen.queryByRole('radio')).toBeNull()
    await user.click(screen.getByRole('button', { name: '放大桌脚' }))
    expect(screen.getByRole('button', { name: '查看全图' })).toBeVisible()
    moveSlider(100)
    const check = screen.getByRole('button', { name: '核对判断' })
    expect(check).toBeDisabled()
    await user.click(screen.getByLabelText('两次曝光相隔 18 分钟'))
    await user.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('没有拍摄时间')
    expect(screen.queryByRole('button', { name: '去现场复现' })).toBeNull()
    await user.click(screen.getByLabelText('桌子向房间中央移了 2 格'))
    await user.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('标尺只写出偶数')
    await user.click(screen.getByLabelText('桌子向房间中央移了 4 格'))
    await user.click(check)
    expect(screen.getByRole('status')).toHaveTextContent('32 厘米')
    expect(onRecreate).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '去现场复现' }))
    expect(onRecreate).toHaveBeenCalledTimes(1)
  })

  it('已有复现记录时可直接复核两张底片', () => {
    render(<FilmComparison recorded onRecreate={vi.fn()} />)
    expect(screen.getByRole('slider', { name: '底片分割线' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '去现场复现' })).toBeEnabled()
    expect(
      screen.getByRole('heading', { name: '已完成现场复现' }),
    ).toBeVisible()
  })

  it('载入失败时不会用缺失的照片判断', () => {
    render(<FilmComparison recorded={false} onRecreate={vi.fn()} />)
    fireEvent.error(screen.getByRole('img', { name: /第 27 格/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('底片未能载入')
    expect(screen.getByRole('slider')).toBeDisabled()
    expect(screen.queryByRole('button', { name: '确认对齐' })).toBeNull()
  })
})
