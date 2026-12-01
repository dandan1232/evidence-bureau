import { expect, test, type Locator, type Page } from '@playwright/test'

const saveKey = 'evidence-bureau:save:vanished-tenant'

async function openTimeline(page: Page) {
  await page.getByRole('button', { name: '材料', exact: true }).click()
  await page.getByRole('button', { name: '打开时间线推理板' }).click()
  return page.getByRole('region', { name: '时间线推理板' })
}

async function orderTimeline(board: Locator) {
  const moveArrival = board.getByRole('button', {
    name: '将住客进入 407提前一位',
  })
  await moveArrival.click()
  await moveArrival.click()
  await board.getByRole('button', { name: '将备用毛巾送达提前一位' }).click()
  await board.getByRole('button', { name: '将隔壁听见拖动声提前一位' }).click()
}

test('材料时间线区分排序和选证错误，正确后立即归档并恢复', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/#/cases/vanished-tenant/investigation')
  const board = await openTimeline(page)
  await expect(board).toBeVisible()
  await expect(board.getByText(/文档 · 四层走廊监控时间摘要/)).toBeVisible()

  const check = board.getByRole('button', { name: '核对时间线' })
  const directEvidence = board.getByRole('radio', { name: '选择备用毛巾送达' })
  const recorded = board.getByText('已记录推理结果')
  await expect(check).toBeDisabled()
  await directEvidence.check()
  await check.click()
  await expect(board.getByText(/顺序还需要调整/)).toBeVisible()
  await expect(recorded).toHaveCount(0)

  await orderTimeline(board)
  await expect(board.getByRole('heading', { level: 3 })).toHaveText([
    '住客进入 407',
    '备用毛巾送达',
    '隔壁听见拖动声',
    '隔壁听见疑似快门声',
  ])

  await board.getByRole('radio', { name: '选择隔壁听见疑似快门声' }).check()
  await check.click()
  await expect(board.getByText(/时间顺序正确。再读一遍记录/)).toBeVisible()
  await expect(recorded).toHaveCount(0)
  await directEvidence.check()

  const savedClueIds = await check.evaluate((element, key) => {
    const button = element as { click: () => void }
    button.click()
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const save = JSON.parse(raw) as { payload: { discoveredClueIds: string[] } }
    return save.payload.discoveredClueIds
  }, saveKey)
  expect(savedClueIds).toContain('timeline-resident-sighting')

  await page.reload()
  await openTimeline(page)
  await expect(recorded).toBeVisible()

  const archive = page.getByRole('button', { name: '档案', exact: true })
  const clue = page.getByRole('heading', { name: '住客在场时间核验' })
  await archive.click()
  await expect(clue).toHaveCount(1)
  await expect(page.getByText('调查方式 · 时间线举证')).toBeVisible()
})

test('浏览器拒绝写入时仍能在本次调查中查看时间线归档', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript((caseSaveKey) => {
    const setItem = Reflect.get(Storage.prototype, 'setItem')
    Storage.prototype.setItem = function (key, value) {
      if (key === caseSaveKey) {
        throw new DOMException('Storage is full', 'QuotaExceededError')
      }
      setItem.call(this, key, value)
    }
  }, saveKey)

  await page.goto('/')
  await page.getByRole('link', { name: /开始调查/ }).click()
  await expect(
    page.getByRole('heading', { name: '被移动过的桌子' }),
  ).toBeVisible()
  const board = await openTimeline(page)
  await orderTimeline(board)
  await board.getByRole('radio', { name: '选择备用毛巾送达' }).check()
  await board.getByRole('button', { name: '核对时间线' }).click()
  await expect(board.getByText('已记录推理结果')).toBeVisible()

  await page.getByRole('button', { name: '档案', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: '住客在场时间核验' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '继续检查物证', exact: true }).click()
  await expect(page.getByText(/进度未保存|存档不可用/)).toBeVisible()
  expect(
    await page.evaluate((key) => localStorage.getItem(key), saveKey),
  ).toBeNull()
})
