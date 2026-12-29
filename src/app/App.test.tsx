import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import caseJson from '../../public/cases/vanished-tenant/case.json'
import messagesJson from '../../public/cases/vanished-tenant/locales/zh-CN.json'
import { useGameStore } from '../state/game-store'
import {
  caseSaveKey,
  saveCaseProgress,
  loadCaseProgress,
} from '../state/save-store'

import { App } from './App'

describe('App', () => {
  beforeEach(() => {
    window.location.hash = ''
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json(caseJson))
        .mockResolvedValueOnce(Response.json(messagesJson))
        .mockResolvedValueOnce(Response.json(caseJson))
        .mockResolvedValueOnce(Response.json(messagesJson)),
    )
  })

  it('加载首发案件并进入调查工作台', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(
      await screen.findByRole('heading', { name: '消失的住客' }),
    ).toBeVisible()
    expect(screen.getByText('EB-01-017')).toBeVisible()
    expect(screen.getAllByText('未检查')).toHaveLength(3)

    await user.click(screen.getByRole('link', { name: /开始调查/ }))

    expect(
      await screen.findByRole(
        'heading',
        { name: '被移动过的桌子' },
        { timeout: 5000 },
      ),
    ).toBeVisible()
    expect(screen.getByRole('toolbar', { name: '调查工具' })).toBeVisible()
  })

  it.each(['investigation', 'debrief'])(
    '进入 %s 提示版本区别并允许保留原档',
    async (page) => {
      const user = userEvent.setup()
      const id = caseJson.id
      const key = caseSaveKey(id)
      saveCaseProgress(
        localStorage,
        id,
        '0.0.9',
        useGameStore.getInitialState(),
      )
      const raw = localStorage.getItem(key)
      window.location.hash = `#/cases/${id}/${page}`
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      render(<App />)
      expect(
        await screen.findByRole('heading', { name: '存档与当前案件版本不同' }),
      ).toBeVisible()
      expect(screen.getByText(/0\.0\.9/)).toBeVisible()
      expect(screen.getByRole('button', { name: '下载原存档' })).toBeVisible()
      await user.click(screen.getByRole('button', { name: '开始新调查' }))
      expect(confirm).toHaveBeenCalledOnce()
      confirm.mockRestore()
      await user.click(screen.getByRole('link', { name: '保留原档并返回' }))
      expect(
        await screen.findByRole('heading', { name: '消失的住客' }),
      ).toBeVisible()
      expect(localStorage.getItem(key)).toBe(raw)
    },
  )

  it('明确确认后开始新调查，不复用原进度', async () => {
    const user = userEvent.setup()
    const id = caseJson.id
    saveCaseProgress(localStorage, id, '0.0.9', {
      ...useGameStore.getInitialState(),
      failedSubmissions: 3,
    })
    window.location.hash = `#/cases/${id}/investigation`
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)
    await user.click(await screen.findByRole('button', { name: '开始新调查' }))
    confirm.mockRestore()
    expect(
      await screen.findByRole(
        'toolbar',
        { name: '调查工具' },
        { timeout: 5000 },
      ),
    ).toBeVisible()
    expect(
      loadCaseProgress(localStorage, id, caseJson.contentVersion),
    ).toMatchObject({
      status: 'restored',
      progress: { failedSubmissions: 0 },
    })
  })

  it('提示期间其他页面写入新进度时禁止覆盖', async () => {
    const user = userEvent.setup()
    const id = caseJson.id
    saveCaseProgress(localStorage, id, '0.0.9', useGameStore.getInitialState())
    window.location.hash = `#/cases/${id}/investigation`
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)
    const restart = await screen.findByRole('button', { name: '开始新调查' })
    saveCaseProgress(
      localStorage,
      id,
      caseJson.contentVersion,
      useGameStore.getInitialState(),
    )
    const key = caseSaveKey(id)
    const newer = localStorage.getItem(key)
    await user.click(restart)
    confirm.mockRestore()
    expect(screen.getByRole('alert')).toHaveTextContent('其他页面已更改存档')
    expect(localStorage.getItem(key)).toBe(newer)
  })

  it('案件请求失败后允许重新读取', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(null, { status: 404 }))
        .mockResolvedValueOnce(Response.json(caseJson))
        .mockResolvedValueOnce(Response.json(messagesJson)),
    )

    render(<App />)

    expect(
      await screen.findByRole('heading', { name: '案件档案暂时无法打开' }),
    ).toBeVisible()

    await user.click(screen.getByRole('button', { name: '重新读取' }))

    expect(
      await screen.findByRole('heading', { name: '消失的住客' }),
    ).toBeVisible()
  })
})
