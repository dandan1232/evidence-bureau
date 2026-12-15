/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test'

const url = '/#/cases/vanished-tenant/debrief'

async function restoreReport(page: Page) {
  await page.addInitScript(() => {
    const now = new Date().toISOString()
    localStorage.setItem(
      'evidence-bureau:save:vanished-tenant',
      JSON.stringify({
        saveSchemaVersion: 1,
        caseId: 'vanished-tenant',
        caseContentVersion: '0.1.0',
        savedAt: now,
        payload: {
          currentEvidenceId: 'moved-desk',
          selectedTool: 'white-light',
          discoveredClueIds: [],
          deductionNodeIds: [],
          unlockedConclusionIds: [],
          completedAt: now,
          rating: {
            score: 612,
            grade: 'B',
            discoveredClues: 6,
            totalClues: 12,
            viewedHintLevels: 2,
            failedSubmissions: 0,
            elapsedMinutes: 31,
          },
        },
      }),
    )
  })
  await page.goto('/?restored=1#/cases/vanished-tenant/debrief')
}

test('未结案不载入视频，已结案可直接按章节回看并保留附录等级限制', async ({
  page,
}) => {
  test.setTimeout(60_000)
  let requested = false
  page.on('request', (request) => {
    if (request.url().endsWith('reconstruction.mp4')) requested = true
  })
  await page.goto(url)
  await expect(page.getByText('尚未形成可归档的结案报告')).toBeVisible()
  await expect(page.locator('video')).toHaveCount(0)
  await restoreReport(page)
  const video = page.locator('video')
  await expect(video).toHaveAttribute('preload', 'none')
  await expect(video).toHaveJSProperty('paused', true)
  expect(requested).toBe(false)
  await expect(page.getByText('达到 A 或 S 评级可解锁后续档案。')).toBeVisible()
  for (const [title, start] of [
    ['延时快门', 14],
    ['北墙检修口', 0],
    ['钥匙编号', 8],
  ] as const) {
    const chapter = page.getByRole('button', { name: new RegExp(title) })
    await chapter.click()
    await expect(chapter).toHaveAttribute('aria-current', 'true', {
      timeout: 10000,
    })
    await expect(video).toHaveJSProperty('paused', false)
    const time = await video.evaluate(
      (player: HTMLVideoElement) => player.currentTime,
    )
    expect(time).toBeGreaterThanOrEqual(start)
    expect(time).toBeLessThan(start + 6)
  }
  expect(requested).toBe(true)
  await expect(video).toHaveJSProperty('duration', 22)
  await video.evaluate((player: HTMLVideoElement) => {
    player.textTracks[0].mode = 'showing'
  })
  await expect
    .poll(() =>
      video.evaluate(
        (player: HTMLVideoElement) => player.textTracks[0]?.cues?.length,
      ),
    )
    .toBe(7)
})

test('回放资源不可用时保留完整文字、评级和返回入口', async ({ page }) => {
  await page.route('**/reconstruction.mp4', (route) => route.abort())
  await restoreReport(page)
  await page.getByRole('button', { name: /钥匙编号/ }).click()
  await expect(page.getByText(/回放暂时无法播放/)).toBeVisible()
  await expect(page.getByText(/住客预设相机延时触发/)).toBeVisible()
  await expect(page.getByLabel('调查评级 B')).toBeVisible()
  await expect(page.getByRole('link', { name: '返回调查台' })).toBeVisible()
})
