import { expect, test, type Page } from '@playwright/test'

const url = '/#/cases/vanished-tenant/investigation'
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
async function visit(page: Page) {
  await page.goto(url)
  await button(page, '现场').click()
  const room = page.getByRole('region', { name: '407 客房现场' })
  await expect(room.locator('canvas')).toBeVisible()
  await expect(room.getByText(/正在布置现场/)).toHaveCount(0, {
    timeout: 20000,
  })
  await expect(room.getByText(/加载失败/)).toHaveCount(0)
  return room
}

test('407 客房可转身、移动、蹲下、开灯及检查物证', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const room = await visit(page)
  await expect(room.getByText('017°')).toBeVisible()
  await button(page, '向右转').click()
  await expect(room.getByText('032°')).toBeVisible()
  await page.keyboard.press('f')
  await expect(button(page, '手电筒')).toHaveAttribute('aria-pressed', 'true')
  await button(page, '窗边').click()
  await expect(room.getByRole('heading', { name: '西墙窗户' })).toBeVisible()
  await button(page, '写字台').click()
  await button(page, '蹲下').click()
  await expect(room.getByText(/从低处/)).toBeVisible()
  await button(page, '向后退').click()
  await button(page, '向后退').click()
  await expect(button(page, '检查相机')).toHaveCount(0)
  await button(page, '向前走').click()
  await button(page, '检查相机').click()
  await expect(
    page.getByRole('heading', { name: '损坏的旧相机' }),
  ).toBeVisible()
  await expect(room).toHaveCount(0)
  expect(errors).toEqual([])
})
