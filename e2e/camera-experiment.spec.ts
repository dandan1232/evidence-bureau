import { expect, test } from '@playwright/test'

test('旧相机能逐步拆解、慢放快门并还原，原实验仍需解锁', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/cases/vanished-tenant/investigation')
  await page.getByRole('button', { name: /损坏的旧相机/ }).click()
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('拆解旧相机')
  const lab = page.getByRole('region', { name: '旧相机拆解' })
  await expect(lab.locator('canvas')).toBeVisible()
  for (const step of [
    '打开后盖',
    '取出胶卷',
    '分离机壳与镜头',
    '放大计时机构',
    '慢放快门',
  ])
    await click(step)
  const slider = lab.getByRole('slider', { name: '快门慢动作' })
  await expect(slider).not.toHaveValue('0')
  await click('暂停慢放')
  await slider.fill('50')
  await expect(lab.getByRole('status')).toHaveText('叶片短暂开启')
  await slider.press('End')
  await expect(lab.getByRole('status')).toHaveText(/快门闭合/)
  await click('上一步')
  await expect(slider).toHaveCount(0)
  await click('重新组装')
  await expect(lab.getByRole('button', { name: '打开后盖' })).toBeEnabled()
  await click('前往快门实验')
  await expect(page.getByText(/尚未开放。先检查旧相机/)).toBeVisible()
  expect(errors).toEqual([])
})

test('相机实验可解锁、对照、归档并在刷新后恢复', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/#/cases/vanished-tenant/investigation')
  await page.getByRole('button', { name: /损坏的旧相机/ }).click()
  const openExperiment = page.getByRole('button', { name: '打开相机实验台' })
  const experiment = page.getByRole('region', { name: '相机快门延时试验' })
  const install = experiment.getByRole('button', { name: '装回计时机构' })

  await openExperiment.click()
  await expect(experiment.getByText(/尚未开放/)).toBeVisible()
  await expect(install).toHaveCount(0)
  await page.getByRole('button', { name: '继续检查物证', exact: true }).click()

  const marker = page.getByRole('button', { name: '记录线索', exact: true })
  await page.getByRole('button', { name: '定位并检查' }).click()
  await marker.click()
  await page.getByRole('button', { name: '继续下一步' }).click()
  await marker.click()

  await openExperiment.click()
  await install.click()
  const press = experiment.getByRole('button', { name: '按下快门' })
  const record = experiment.getByRole('button', { name: '记录试验观察' })

  await press.click()
  await expect(experiment.getByText('按下即触发')).toBeVisible()
  await expect(record).toBeDisabled()
  await experiment.getByRole('radio', { name: '5 秒', exact: true }).check()
  await press.click()
  await expect(experiment.getByText('5 秒后触发', { exact: true })).toBeVisible(
    {
      timeout: 10_000,
    },
  )
  await record.click()
  await expect(experiment.getByText(/观察已写入证据档案/)).toBeVisible()

  const viewRecord = page.getByRole('button', { name: '查看实验记录' })
  await viewRecord.focus()
  await expect(viewRecord).toBeFocused()
  await page.keyboard.press('Enter')
  const result = page.getByRole('heading', { name: '相机快门延时实验记录' })
  await expect(result).toBeFocused()
  await expect(result).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('调查方式 · 快门对照实验')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage
          .getItem('evidence-bureau:save:vanished-tenant')
          ?.includes('camera-timer-experiment-result'),
      ),
    )
    .toBe(true)

  await page.reload()
  await expect(page.getByRole('checkbox', { name: '轻松调查' })).toBeChecked()
  await page.getByRole('button', { name: '档案', exact: true }).click()
  await expect(result).toBeVisible()
  await expect(result).not.toBeFocused()
})
