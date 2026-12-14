import {readFileSync} from 'node:fs';
import {join} from 'node:path';

import {expect, test} from './fixtures';

import type {Page} from '@playwright/test';

const FILES = join(import.meta.dirname, 'files');

function fixture(name: string) {
  return join(FILES, name);
}

/** 파일 고르기로 문서를 연다. */
/** 발표 화면(`SlideDeck`). 뒤의 문서 보기와 같은 제목이 있으므로 이 안에서 찾는다. */
function deck(page: Page) {
  return page.locator('.slidedeck-root');
}

async function open(page: Page, ...names: string[]) {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles(names.map(fixture));
  await expect(page.getByRole('navigation', {name: '문서'})).toBeVisible();
}

test('shows the drop hint and the sample cards', async ({page}) => {
  await page.goto('/');
  await expect(page.getByText(/끌어다 놓으면/)).toBeVisible();
  const samples = page.getByRole('region', {name: '견본으로 해 보기'});
  await expect(samples.getByRole('button')).toHaveCount(3);
  await expect(samples.getByRole('button', {name: /문법 둘러보기/})).toBeVisible();
  await expect(samples.getByRole('link', {name: '출처 · Public domain'})).toBeVisible();
});

test('renders a dropped markdown file', async ({page}) => {
  await page.goto('/');
  // 창에 파일을 놓는다(앱은 window 의 drop 을 받는다).
  const text = readFileSync(fixture('syntax.md'), 'utf8');
  await page.evaluate(text => {
    const data = new DataTransfer();
    data.items.add(new File([text], 'syntax.md', {type: 'text/markdown'}));
    window.dispatchEvent(new DragEvent('drop', {dataTransfer: data, cancelable: true}));
  }, text);

  const article = page.getByRole('article');
  await expect(
    article.getByRole('heading', {name: '문법 확인', level: 1})
  ).toBeVisible();
  await expect(article.getByRole('table')).toBeVisible();
  await expect(article.getByRole('checkbox')).toHaveCount(2);
  await expect(article.getByText('const', {exact: true})).toHaveClass(/text-/);
  await expect(article.getByRole('math', {name: 'e^{i\\pi}+1=0'})).toBeVisible();
  await expect(article.locator('svg[role="img"]')).toBeVisible();
  await expect(article.getByText('passing')).toBeVisible();
});

test('follows wiki links and marks missing pages', async ({page}) => {
  await open(page, 'Home.md', 'Guide.md', 'dot.svg');
  const article = page.getByRole('article');
  // 문서의 그림 주소(`images/dot.svg`)는 받은 그림을 파일 이름으로 찾는다.
  const image = article.getByRole('img', {name: '파란 점'});
  await expect(image).toHaveAttribute('src', /^blob:/);
  await expect
    .poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(article.getByRole('button', {name: 'Missing Page'})).toHaveClass(
    /text-destructive/
  );
  await article.getByRole('button', {name: 'Guide'}).click();
  await expect(article.getByRole('heading', {name: 'Guide', level: 1})).toBeVisible();
  await article.getByRole('button', {name: 'Home'}).click();
  await expect(article.getByRole('heading', {name: 'Home', level: 1})).toBeVisible();
});

test('edits a block visually and inserts math from the slash menu', async ({page}) => {
  await open(page, 'Guide.md');
  await page.getByRole('button', {name: '비주얼 편집'}).click();
  await page.getByText('안내 문서다.').click();
  const block = page.getByRole('textbox', {name: '블록 편집'});
  await block.fill('고친 안내 문서다.');
  await block.press('Escape');

  const append = page.getByPlaceholder(/명령을 열거나/);
  await append.fill('/수식');
  await page.getByRole('button', {name: '수식', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: '수식 편집기'});
  await dialog.getByLabel('LaTeX').fill('a^2+b^2=c^2');
  await dialog.getByRole('button', {name: '삽입'}).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', {name: '원문 편집'}).click();
  await expect(page.locator('textarea')).toHaveValue(
    '# Guide\n\n고친 안내 문서다.\n\n$$\na^2+b^2=c^2\n$$\n'
  );
});

test('updates the preview while typing source', async ({page}) => {
  await open(page, 'Guide.md');
  await page.getByRole('button', {name: '원문 편집'}).click();
  const editor = page.locator('textarea');
  await editor.press('ControlOrMeta+End');
  await editor.pressSequentially('\n\n## 새 절');
  await expect(
    page
      .getByRole('complementary', {name: '미리보기'})
      .getByRole('heading', {name: '새 절'})
  ).toBeVisible();
});

test('presents, keeps ink and shows it again', async ({page}) => {
  await open(page, 'Deck.md');
  await page.getByRole('button', {name: '발표'}).click();
  await expect(deck(page).getByRole('heading', {name: '첫 장'})).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(deck(page).getByRole('heading', {name: '둘째 장'})).toBeVisible();
  await page.keyboard.press('o');
  await expect(page.getByText('슬라이드 개요')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('슬라이드 개요')).toBeHidden();

  await page.keyboard.press('p');
  const layer = page.getByTestId('slide-ink-layer').first();
  const box = await layer.boundingBox();
  if (!box) throw new Error('잉크 층이 보이지 않는다');
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(
      box.x + box.width * (0.3 + i * 0.03),
      box.y + box.height * 0.5
    );
  }
  await page.mouse.up();
  await expect(layer.locator('path:not([data-testid])')).toHaveCount(1);

  await page.getByRole('button', {name: '발표 종료'}).click();
  await page.getByRole('alertdialog').getByRole('button', {name: '유지'}).click();
  await expect(page.getByRole('button', {name: '발표 종료'})).toBeHidden();

  await page.getByRole('button', {name: '발표'}).click();
  await page.keyboard.press('ArrowRight');
  await expect(
    page.getByTestId('slide-ink-layer').first().locator('path:not([data-testid])')
  ).toHaveCount(1);
});

test('keeps the deck clickable after a context menu dialog closes', async ({page}) => {
  await open(page, 'Deck.md');
  await page.getByRole('button', {name: '발표'}).click();
  await expect(deck(page).getByRole('heading', {name: '첫 장'})).toBeVisible();
  const stage = deck(page).locator('main');

  // 메뉴 항목이 대화상자를 연다. 대화상자를 닫은 뒤 body 에 pointer-events: none 이 남으면 다음 클릭이 닿지
  // 않는다(src/dependencies.test.ts).
  await stage.click({button: 'right', position: {x: 60, y: 60}});
  await page.getByRole('menuitem', {name: /키보드 단축키/}).click();
  const help = page.getByRole('dialog', {name: '발표 단축키'});
  await help.getByRole('button', {name: 'Close'}).click();
  await expect(help).toBeHidden();
  await stage.click({position: {x: 60, y: 60}, timeout: 5_000});
  await expect(deck(page).getByRole('heading', {name: '둘째 장'})).toBeVisible();

  await page.keyboard.press('p');
  const layer = page.getByTestId('slide-ink-layer').first();
  const box = await layer.boundingBox();
  if (!box) {
    throw new Error('잉크 층이 보이지 않는다');
  }
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, {steps: 10});
  await page.mouse.up();
  await expect(layer.locator('path:not([data-testid])')).toHaveCount(1);

  await stage.click({button: 'right', position: {x: 60, y: 60}});
  await page.getByRole('menuitem', {name: /발표 종료/}).click();
  const keep = page.getByRole('alertdialog');
  await keep.getByRole('button', {name: '취소'}).click();
  await expect(keep).toBeHidden();
  await page.getByRole('button', {name: '발표 종료'}).click({timeout: 5_000});
  await keep.getByRole('button', {name: '버리기'}).click();
  await expect(deck(page)).toBeHidden();
});

test('closes only the color list when Escape is pressed in the badge dialog', async ({
  page,
}) => {
  await open(page, 'Guide.md');
  await page.getByRole('button', {name: '비주얼 편집'}).click();
  await page.getByPlaceholder(/명령을 열거나/).fill('/뱃지');
  await page.getByRole('button', {name: '뱃지', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: '뱃지 편집기'});
  await dialog.getByLabel('메시지').fill('passing');

  // 대화상자 안에서 연 선택 목록은 대화상자 위의 층이다. Escape 는 맨 위 층만 닫는다
  // (src/dependencies.test.ts).
  await dialog.getByRole('combobox').click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(dialog).toHaveAttribute('data-state', 'open');

  await dialog.getByRole('button', {name: '삽입'}).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', {name: '원문 편집'}).click({timeout: 5_000});
  await expect(page.locator('textarea')).toHaveValue(/:badge\[\|passing\|blue\]/);
});

test('opens the presenter view in a new window', async ({page}) => {
  await open(page, 'Deck.md');
  await page.getByRole('button', {name: '발표'}).click();
  await expect(deck(page).getByRole('heading', {name: '첫 장'})).toBeVisible();
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.keyboard.press('n'),
  ]);
  await expect(popup.getByText('발표자 노트')).toBeVisible();
  await expect(popup.getByText('첫 장의 노트')).toBeVisible();
  await expect(popup.getByText(/^\d{1,2}:\d{2}/).first()).toBeVisible();
  // 스타일시트가 옮겨졌다: 레이아웃 클래스가 먹는다.
  const display = await popup
    .locator('body > div')
    .first()
    .evaluate(el => getComputedStyle(el).display);
  expect(display).toBe('flex');
  await popup.close();
});

test('exports the edited document as markdown', async ({page}) => {
  await open(page, 'Guide.md');
  await page.getByRole('button', {name: '원문 편집'}).click();
  const editor = page.locator('textarea');
  await editor.fill('# Guide\n\n내보낼 글.\n');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', {name: '내보내기'}).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Guide.md');
  const path = await download.path();
  expect(readFileSync(path, 'utf8')).toBe('# Guide\n\n내보낼 글.\n');
});

test('opens a sample set from the empty screen', async ({page}) => {
  await page.goto('/');
  await page
    .getByRole('region', {name: '견본으로 해 보기'})
    .getByRole('button', {name: /문법 둘러보기/})
    .click();
  const list = page.getByRole('navigation', {name: '문서'});
  await expect(list.getByRole('button')).toHaveCount(3);
  const article = page.getByRole('article');
  await expect(
    article.getByRole('heading', {name: 'Markdown Tour', level: 1})
  ).toBeVisible();
  await expect
    .poll(() =>
      article
        .getByRole('img', {name: 'A small bar chart'})
        .evaluate(el => (el as HTMLImageElement).naturalWidth)
    )
    .toBeGreaterThan(0);
  await article.getByRole('button', {name: 'Math and Diagrams'}).first().click();
  await expect(
    article.getByRole('heading', {name: 'Math and Diagrams', level: 1})
  ).toBeVisible();
});
