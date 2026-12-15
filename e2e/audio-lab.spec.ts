import { test, expect } from '@playwright/test'

test('按证词模拟声音，支持变速、静音标记和刷新后核对档案', async ({ page }) => {
  await page.goto('/#/cases/vanished-tenant/investigation')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('材料')
  await click('录音波形分析')
  const lab = page.getByRole('region', { name: '录音波形分析' })
  await lab.getByLabel('播放速度').selectOption('0.5')
  await click('静音')
  await click('播放')
  await expect
    .poll(() =>
      lab
        .locator('audio')
        .evaluate((node: HTMLAudioElement) => node.currentTime),
    )
    .toBeGreaterThan(0)
  await click('暂停')
  await expect(lab.locator('audio')).toHaveJSProperty('playbackRate', 0.5)
  await expect(lab.locator('audio')).toHaveJSProperty('muted', true)
  await click('定位片段 A')
  await click('标记拖动声')
  await click('定位片段 B')
  await click('标记快门声')
  await lab.getByRole('radio', { name: /只能确认声响的先后/ }).check()
  await click('归档判断')
  await expect(lab.getByText(/已归档。赵铭/)).toBeVisible()
  await page.reload()
  await click('档案')
  await expect(
    page.getByRole('heading', { name: '隔壁证词的声音顺序复核' }),
  ).toHaveCount(1)
})
