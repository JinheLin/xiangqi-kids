import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const square = (page: Page, i: number) => page.getByTestId('flip-' + i);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const hidden = (page: Page) => page.getByRole('button', { name: /^暗子/ });

test('翻棋入口、双人翻子、悔棋、保留棋盘与重开', async ({ page, isMobile }, info) => {
  await page.goto('/#/learn');
  const open = page.getByRole('navigation').getByRole('button', { name: '翻棋', exact: true });
  await expect(open).toBeInViewport({ ratio: 1 });
  await open.click();
  await expect(hidden(page)).toHaveCount(32);
  await expect(button(page, '重新开始')).toBeInViewport({ ratio: 1 });
  const board = page.getByRole('group', { name: '翻棋棋盘' });
  await expect(board).toBeInViewport({ ratio: 1 });
  expect((await square(page, 0).boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await button(page, '双人同屏').click();
  await button(page, '提示').click();
  await expect(board.locator('.flip-star')).toHaveCount(1);
  const first = square(page, 0);
  if (isMobile) await first.tap(); else await first.click();
  const label = await first.getAttribute('aria-label');
  expect(label).toMatch(/^[红黑]方/);
  await expect(page.locator('.flip-score')).toContainText('一号 · ' + label!.slice(0, 2));
  await expect(page.locator('.flip-status')).toContainText(label!.startsWith('红') ? '黑方走棋' : '红方走棋');
  await button(page, '悔棋').click();
  await expect(hidden(page)).toHaveCount(32);
  await first.click();
  await expect(first).toHaveAttribute('aria-label', label!);
  await square(page, 1).click();
  await button(page, '学习地图').click();
  await open.click();
  await expect(hidden(page)).toHaveCount(30);
  if (info.project.name === 'oppo-pad3-landscape') {
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: size.height, height: size.width });
    await expect(first).toHaveAttribute('aria-label', /第1行第4列/);
    await expect(square(page, 1)).toHaveAttribute('aria-label', /第2行第4列/);
    await expect(hidden(page)).toHaveCount(30);
    await page.setViewportSize(size);
  }
  await button(page, '重新开始').click(); await button(page, '接着下').click();
  await expect(hidden(page)).toHaveCount(30);
  await button(page, '重新开始').click(); await button(page, '重新开局').click();
  await expect(hidden(page)).toHaveCount(32);
});

test('人机回合自动回复，切页暂停，悔棋撤回整轮', async ({ page }) => {
  await page.goto('/#/flip');
  await square(page, 0).click();
  await expect(square(page, 1)).toHaveAttribute('aria-disabled', 'true');
  await button(page, '自由练习').click();
  await page.waitForTimeout(1100);
  await expect(page.locator('.flip-disc.back')).toHaveCount(31);
  await button(page, '翻棋').click();
  await expect(hidden(page)).toHaveCount(30);
  await expect(page.locator('.flip-status')).toContainText('轮到你了');
  await button(page, '悔棋').click();
  await expect(hidden(page)).toHaveCount(32);
  await square(page, 2).click();
  await button(page, '悔棋').click();
  await page.waitForTimeout(1100);
  await expect(hidden(page)).toHaveCount(32);
});

test('选子后不能误翻，按提示吃子和走空格', async ({ page }) => {
  // Identity shuffle keeps the same fixed faces for both orientations.
  await page.addInitScript(() => { Math.random = () => 0.99999; });
  await page.goto('/#/flip');
  await button(page, '双人同屏').click();
  // Black rook at 8, red horse at 17, black cannon at 9, red rook at 16.
  for (const i of [8, 17, 9, 16]) await square(page, i).click();
  await square(page, 8).click();
  await square(page, 0).click();
  await expect(hidden(page)).toHaveCount(28);
  await expect(page.locator('.flip-status')).toContainText('暗子不能吃');
  await square(page, 8).click();
  await button(page, '提示').click();
  await expect(square(page, 16)).toHaveAttribute('aria-label', /推荐/);
  await square(page, 16).click();
  await expect(page.locator('.flip-score')).toContainText('红方 15');
  await expect(square(page, 8)).toHaveAttribute('aria-label', /^空格/);
  await square(page, 17).click();
  await square(page, 16).click();
  await expect(page.locator('.flip-status')).toContainText('比你大');
  await square(page, 17).click();
  await square(page, 1).click();
  await square(page, 16).click();
  await square(page, 8).click();
  await expect(square(page, 8)).toHaveAttribute('aria-label', /^黑方车/);
});

async function chooseBoard(page: Page, title: '半盘' | '全盘单副' | '全盘双副') {
  const select = page.getByRole('combobox', { name: '棋盘玩法' });
  if (await select.isVisible()) {
    await select.selectOption({ label: title });
    await expect(select.locator('option:checked')).toHaveText(title);
  } else {
    await button(page, title).click();
    await expect(button(page, title)).toHaveAttribute('aria-pressed', 'true');
  }
}

test('三种棋盘分别保留对局、暗子和悔棋，刷新记住玩法', async ({ page }, info) => {
  await page.goto('/#/flip');
  await button(page, '双人同屏').click();
  await square(page, 0).click();
  const half = await square(page, 0).getAttribute('aria-label');
  const grid = page.getByRole('group', { name: '翻棋棋盘' });
  const empty = grid.getByRole('button', { name: /^空格/ });
  await chooseBoard(page, '全盘单副');
  await expect(grid.getByRole('button')).toHaveCount(64);
  await expect(hidden(page)).toHaveCount(32);
  await expect(empty).toHaveCount(32);
  await expect(grid).toBeInViewport({ ratio: 1 });
  await expect(button(page, '重新开始')).toBeInViewport({ ratio: 1 });
  await empty.first().click();
  await expect(page.locator('.flip-status')).toContainText('空格');
  await button(page, '提示').click();
  await grid.locator('.flip-cell:has(.flip-star)').click();
  const single = await grid.getByRole('button').allTextContents();
  await expect(hidden(page)).toHaveCount(31);
  await chooseBoard(page, '全盘双副');
  await expect(hidden(page)).toHaveCount(64);
  await expect(page.locator('.flip-score')).toContainText('红方 32');
  await expect(page.locator('.flip-score')).toContainText('黑方 32');
  await expect(grid).toBeInViewport({ ratio: 1 });
  await expect(button(page, '重新开始')).toBeInViewport({ ratio: 1 });
  if (info.project.name.includes('pad3')) expect((await square(page, 63).boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await square(page, 63).click();
  const last = await square(page, 63).getAttribute('aria-label');
  expect(last).toMatch(/^[红黑]方.*第8行第8列/);
  if (info.project.name === 'oppo-pad3-landscape') {
    await page.setViewportSize({ width: 800, height: 1120 });
    await expect(square(page, 63)).toHaveAttribute('aria-label', last!);
    await expect(grid).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 1120, height: 800 });
  }
  await chooseBoard(page, '半盘');
  await expect(square(page, 0)).toHaveAttribute('aria-label', half!);
  await chooseBoard(page, '全盘单副');
  expect(await grid.getByRole('button').allTextContents()).toEqual(single);
  await button(page, '悔棋').click();
  await expect(hidden(page)).toHaveCount(32);
  await chooseBoard(page, '全盘双副');
  await expect(square(page, 63)).toHaveAttribute('aria-label', last!);
  await button(page, '重新开始').click();
  await button(page, '重新开局').click();
  await expect(hidden(page)).toHaveCount(64);
  await chooseBoard(page, '全盘单副');
  await page.reload();
  await expect(empty).toHaveCount(32);
  await expect(hidden(page)).toHaveCount(32);
});

test('切换大棋盘时暂停电脑，返回后恢复原来的回合', async ({ page }) => {
  await page.goto('/#/flip');
  await expect(hidden(page)).toHaveCount(32);
  await chooseBoard(page, '全盘双副');
  await square(page, 63).click();
  await chooseBoard(page, '全盘单副');
  await hidden(page).first().click();
  await expect(page.locator('.flip-score')).toContainText('2 步');
  await button(page, '悔棋').click();
  await expect(hidden(page)).toHaveCount(32);
  await chooseBoard(page, '全盘双副');
  await expect(hidden(page)).toHaveCount(63);
  await expect(hidden(page)).toHaveCount(62);
  await expect(page.locator('.flip-score')).toContainText('2 步');
});
