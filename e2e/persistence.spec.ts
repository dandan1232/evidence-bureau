import { expect, test } from '@playwright/test'

test('无法访问浏览器存储时仍能打开案件并进入调查', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Storage is unavailable', 'SecurityError')
      },
    })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: '消失的住客' })).toBeVisible()
  await page.getByRole('link', { name: /开始调查/ }).click()
  await expect(
    page.getByRole('heading', { name: '被移动过的桌子' }),
  ).toBeVisible()
  await expect(page.getByText(/进度未保存|存档不可用/)).toBeVisible()
  await page.getByRole('button', { name: '材料', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: '证词与案件材料' }),
  ).toBeVisible()
})

test('未做改动的旧标签页离开时保留另一标签页的存档', async ({
  context,
  page,
}) => {
  test.setTimeout(60_000)
  const investigation = '/#/cases/vanished-tenant/investigation'
  const saveKey = 'evidence-bureau:save:vanished-tenant'
  const oldTab = await context.newPage()
  await oldTab.goto(investigation)
  await expect(
    oldTab.getByRole('heading', { name: '被移动过的桌子' }),
  ).toBeVisible()
  await page.goto(investigation)
  await page
    .getByRole('toolbar', { name: '调查工具' })
    .getByRole('button', { name: /线框/ })
    .click()
  await expect(page.getByText('进度已保存', { exact: true })).toBeVisible()
  const saved = await page.evaluate((key) => localStorage.getItem(key), saveKey)
  expect(saved).toContain('"selectedTool":"wireframe"')

  await oldTab.getByRole('link', { name: '返回案件简报' }).click()
  await expect(
    oldTab.getByRole('heading', { name: '消失的住客' }),
  ).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBe(
    saved,
  )
})
