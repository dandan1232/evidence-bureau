import { test, expect } from '@playwright/test'
test('照片对位需要近景和远景同时吻合，错误角度不归档', async ({ page }) => {
  await page.goto('/#/cases/vanished-tenant/investigation')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('材料')
  await click('照片机位反推')
  const view = page.getByRole('region', { name: '照片机位反推' })
  await expect(view.locator('canvas')).toBeVisible()
  await click('核对机位')
  await expect(view.getByRole('status')).toContainText('向后退')
  await expect(page.getByRole('button', { name: '查看实验记录' })).toHaveCount(
    0,
  )
  for (const [name, value] of Object.entries({
    照片叠加比例: '65',
    距北墙: '4.8',
    左右平移: '-1.18',
    俯仰角: '-10',
    水平转角: '17',
  })) {
    await view.getByRole('slider', { name }).fill(value)
  }
  await expect(view.getByText(/最大偏差 0.0%/)).toBeVisible()
  await click('核对机位')
  await expect(view.getByRole('status')).toContainText('已归档')
  await click('查看实验记录')
  await expect(
    page.getByRole('heading', { name: '客房勘验照的拍摄位置' }),
  ).toHaveCount(1)
})
