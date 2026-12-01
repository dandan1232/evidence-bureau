import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import caseJson from '../../../public/cases/vanished-tenant/case.json'
import messages from '../../../public/cases/vanished-tenant/locales/zh-CN.json'
import { CaseDefinitionSchema } from '../../cases/schema'
import { useGameStore } from '../../state/game-store'
import { TimelineBoard } from './TimelineBoard'

const bundle = {
  caseDefinition: CaseDefinitionSchema.parse(caseJson),
  locale: 'zh-CN',
  messages,
}

const { timelinePuzzle } = bundle.caseDefinition
if (!timelinePuzzle) throw new Error('案件缺少时间线推理板配置')
const puzzle = timelinePuzzle

describe('时间线推理板', () => {
  beforeEach(() => useGameStore.getState().resetInvestigation())

  async function putInOrder(user: ReturnType<typeof userEvent.setup>) {
    const moveShutter = screen.getByRole('button', {
      name: '将隔壁听见疑似快门声推后一位',
    })
    moveShutter.focus()
    await user.keyboard('{Enter}{Enter}{Enter}')
    expect(moveShutter).toHaveFocus()
    await user.click(
      screen.getByRole('button', { name: '将住客进入 407提前一位' }),
    )
  }

  it('顺序错误时只提示核对时间，并保留已选证据', async () => {
    const user = userEvent.setup()
    render(<TimelineBoard bundle={bundle} puzzle={puzzle} />)
    const directEvidence = screen.getByRole('radio', {
      name: '选择备用毛巾送达',
    })
    await user.click(directEvidence)
    await user.click(screen.getByRole('button', { name: '核对时间线' }))

    expect(screen.getByText(/顺序还需要调整/)).toBeVisible()
    expect(directEvidence).toBeChecked()
    expect(screen.queryByText('已记录推理结果')).not.toBeInTheDocument()
    expect(useGameStore.getState().discoveredClueIds).toEqual([])
  })

  it('顺序正确但选错证据时，提示重新读记录', async () => {
    const user = userEvent.setup()
    render(<TimelineBoard bundle={bundle} puzzle={puzzle} />)
    await putInOrder(user)
    await user.click(screen.getByRole('radio', { name: '选择隔壁听见拖动声' }))
    await user.click(screen.getByRole('button', { name: '核对时间线' }))

    expect(screen.getByText(/时间顺序正确。再读一遍记录/)).toBeVisible()
    expect(screen.queryByText('已记录推理结果')).not.toBeInTheDocument()
    expect(useGameStore.getState().discoveredClueIds).toEqual([])
  })

  it('顺序和证据都正确时，展示反馈并记录案件线索', async () => {
    const user = userEvent.setup()
    render(<TimelineBoard bundle={bundle} puzzle={puzzle} />)
    await putInOrder(user)
    await user.click(screen.getByRole('radio', { name: '选择备用毛巾送达' }))
    await user.click(screen.getByRole('button', { name: '核对时间线' }))

    expect(screen.getByText('已记录推理结果')).toBeVisible()
    expect(screen.getByText(messages['timeline.feedback'])).toBeVisible()
    expect(useGameStore.getState().discoveredClueIds).toEqual([
      puzzle.resultClueId,
    ])
  })

  it('已有记录时恢复结果，并允许重新核对同一时间线', async () => {
    const user = userEvent.setup()
    useGameStore.getState().discoverClue(puzzle.resultClueId)
    render(<TimelineBoard bundle={bundle} puzzle={puzzle} />)
    const check = screen.getByRole('button', { name: '核对时间线' })

    expect(screen.getByText('已记录推理结果')).toBeVisible()
    await putInOrder(user)
    await user.click(screen.getByRole('radio', { name: '选择备用毛巾送达' }))
    await user.click(check)
    expect(screen.getByText('时间顺序和证据选择都正确。')).toBeVisible()
    expect(useGameStore.getState().discoveredClueIds).toEqual([
      puzzle.resultClueId,
    ])

    await user.click(screen.getByRole('button', { name: '重新排列' }))
    expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(
      '隔壁听见疑似快门声',
    )
    expect(check).toBeDisabled()
    expect(screen.getByText('已记录推理结果')).toBeVisible()
  })
})
