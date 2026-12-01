import { expect, test } from '@playwright/test'

test('材料时间线区分排序和选证错误，正确后归档并恢复', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/#/cases/vanished-tenant/investigation')
  const materials = page.getByRole('button', { name: '材料', exact: true })
  const openTimeline = page.getByRole('button', { name: '打开时间线推理板' })
  const board = page.getByRole('region', { name: '时间线推理板' })

  await materials.click()
  await openTimeline.click()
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

  const moveArrival = board.getByRole('button', {
    name: '将住客进入 407提前一位',
  })
  await moveArrival.click()
  await moveArrival.click()
  await board.getByRole('button', { name: '将备用毛巾送达提前一位' }).click()
  await board.getByRole('button', { name: '将隔壁听见拖动声提前一位' }).click()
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
  await check.click()
  await expect(recorded).toBeVisible()

  const archive = page.getByRole('button', { name: '档案', exact: true })
  const clue = page.getByRole('heading', { name: '住客在场时间核验' })
  await archive.click()
  await expect(clue).toBeVisible()
  await expect(page.getByText('调查方式 · 时间线举证')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage
          .getItem('evidence-bureau:save:vanished-tenant')
          ?.includes('timeline-resident-sighting'),
      ),
    )
    .toBe(true)

  await page.reload()
  await materials.click()
  await openTimeline.click()
  await expect(recorded).toBeVisible()
  await archive.click()
  await expect(clue).toHaveCount(1)
})
