import { expect, test, type Page } from '@playwright/test'

async function openReview(page: Page) {
  await page.getByRole('button', { name: '材料', exact: true }).click()
  await page.getByRole('button', { name: '逐帧查看走廊监控' }).click()
  return page.getByRole('region', { name: '走廊监控取证' })
}

const url = '/#/cases/vanished-tenant/investigation'

test('走廊双机位同步播放、定位门缝第一帧并验证推断，刷新后仍可回看', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await expect(page.locator('video')).toHaveCount(0)
  const review = await openReview(page)
  const button = (name: string) =>
    review.getByRole('button', { name, exact: true })
  const position = review.getByRole('slider', { name: '监控帧位置' })
  await expect(button('上一帧')).toBeDisabled()
  await button('播放').click()
  await expect(position).not.toHaveValue('0')
  await button('暂停').click()
  await button('放大B机位').click()
  await expect(review.locator('[data-camera=B]')).toHaveAttribute(
    'data-zoom',
    'true',
  )
  await position.fill('197')
  await button('标记当前帧').click()
  await expect(review.getByRole('status')).toContainText('再前进 1 帧')
  await button('下一帧').click()
  await expect(review.getByText('21:05:02:06', { exact: true })).toBeVisible()
  await expect
    .poll(() =>
      review.locator('video').evaluateAll((nodes) =>
        nodes.map((node) => {
          const v = node as HTMLVideoElement
          return v.paused && !v.seeking ? Math.floor(v.currentTime * 24) : -1
        }),
      ),
    )
    .toEqual([198, 198])
  await button('标记当前帧').click()
  await button('住客本人开了门').click()
  await expect(review.getByRole('status')).toContainText('没拍到门内人的脸')
  await expect(page.getByRole('button', { name: '查看监控记录' })).toHaveCount(
    0,
  )
  await button('门开了一条缝，无法辨认应门人').click()
  await expect(review.getByRole('status')).toContainText('已归档')
  await page.reload()
  await openReview(page)
  await button('回看标记帧').click()
  await expect(position).toHaveValue('198')
  await position.press('ArrowLeft')
  await expect(position).toHaveValue('197')
  await page.getByRole('button', { name: '查看监控记录' }).click()
  await expect(
    page.getByRole('heading', { name: '407 号房门缝亮光出现的第一帧' }),
  ).toHaveCount(1)
  await expect(page.getByText('调查方式 · 双机位同步逐帧比对')).toBeVisible()
  expect(errors).toEqual([])
})

test('走廊监控任一机位加载失败时禁止归档，允许重试和返回材料', async ({
  page,
}) => {
  await page.route('**/corridor-b.mp4', (route) => route.abort())
  await page.goto(url)
  const review = await openReview(page)
  await expect(review.getByRole('alert')).toContainText('监控加载失败')
  await expect(review.getByRole('button', { name: '标记当前帧' })).toHaveCount(
    0,
  )
  await page.unroute('**/corridor-b.mp4')
  await review.getByRole('button', { name: '重新加载监控' }).click()
  await expect(review.getByRole('button', { name: '播放' })).toBeEnabled()
  await page.getByRole('button', { name: '材料', exact: true }).last().click()
  await expect(
    page.getByRole('button', { name: '逐帧查看走廊监控' }),
  ).toBeVisible()
  await expect(page.locator('video')).toHaveCount(0)
})
