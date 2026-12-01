import { expect, test } from '@playwright/test'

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
