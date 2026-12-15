import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AudioLab } from './AudioLab'
import { BINS, waveformPath } from './waveform'

const bytes = new ArrayBuffer(44 + 12 * 24_000 * 2)
const samples = new DataView(bytes)
samples.setUint16(20, 1, true)
samples.setUint16(22, 1, true)
samples.setUint32(24, 24_000, true)
samples.setUint16(34, 16, true)
samples.setInt16(44 + 400 * 522 * 2, 16_384, true)
samples.setInt16(44 + 400 * 522 * 2 + 2, -8_192, true)

const button = (name: string) => screen.getByText(name, { selector: 'button' })

describe('录音波形分析', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(bytes)))
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL() {
          return 'blob:audio-lab'
        }
        static revokeObjectURL() {}
      },
    )
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('波形保留单个采样点的瞬时峰值，拒绝损坏的录音', () => {
    const path = waveformPath(bytes)
    expect(path.match(/M/g)).toHaveLength(BINS)
    expect(path).toContain('M522.5 36V132')
    expect(() => waveformPath(new ArrayBuffer(12))).toThrow()
  })

  it('静音下可定位和标记，错误标记或错误判断不归档', async () => {
    const onRecord = vi.fn()
    render(<AudioLab recorded={false} onRecord={onRecord} />)
    await waitFor(() => expect(button('播放')).toBeEnabled())
    fireEvent.click(button('静音'))
    expect(button('取消静音')).toBeVisible()
    fireEvent.click(button('标记拖动声'))
    expect(screen.getByText(/这里是平稳的环境底噪/)).toBeInTheDocument()
    fireEvent.click(button('定位片段 A'))
    fireEvent.click(button('标记快门声'))
    expect(screen.queryByText('归档判断')).toBeNull()
    fireEvent.click(button('标记拖动声'))
    expect(screen.queryByText('归档判断')).toBeNull()
    fireEvent.change(screen.getByLabelText('波形播放位置'), {
      target: { value: '8.75' },
    })
    fireEvent.click(button('标记快门声'))
    expect(button('归档判断')).toBeDisabled()
    fireEvent.click(screen.getByLabelText('两次声响正好相隔 18 分钟'))
    fireEvent.click(button('归档判断'))
    expect(onRecord).not.toHaveBeenCalled()
    fireEvent.click(
      screen.getByLabelText('只能确认声响的先后，无法证明住客在场'),
    )
    fireEvent.click(button('归档判断'))
    expect(onRecord).toHaveBeenCalledOnce()
  }, 30_000)

  it('已有记录时仍可复听，但不会重复归档', async () => {
    render(<AudioLab recorded onRecord={vi.fn()} />)
    await waitFor(() => expect(button('定位片段 B')).toBeEnabled())
    expect(screen.getByRole('status')).toHaveTextContent('已归档')
    expect(screen.queryByRole('button', { name: '归档判断' })).toBeNull()
  })
})
