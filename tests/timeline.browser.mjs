import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chromium } from 'playwright';

const source = readFileSync(new URL('../X easy Media Downloader.user.js', import.meta.url), 'utf8');

// X stretches the other actions, but Grok has a separate, top-aligned inner row.
// Rebuild absolute-positioned cells on Back, before the userscript's delayed scan.
async function timeline(t, restoreByPost = false) {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 640, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    t.after(() => assert.deepEqual(errors, []));
    await page.route('**/*', route => route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><style>
            body { margin: 0; }
            main { position: relative; max-width: 598px; }
            section { position: absolute; width: 100%; }
            article { padding-block: 12px; padding-inline: 64px 16px; overflow: hidden; }
            article > a { display: block; height: 190px; }
            [role=group] { display: flex; position: relative; gap: 4px; margin-top: 12px; justify-content: space-between; }
            .count { display: flex; flex: 1; min-width: 0; }
            .grok { margin-right: 8px; }
            .grok > div { display: flex; }
            .native { display: flex; align-items: center; min-height: 20px; padding: 0; border: 0; }
            .native svg { width: 19px; height: 19px; }
            .detail article { padding-inline: 16px; }
            .detail [role=group] { min-height: 48px; align-items: center; }
        </style><main></main>`
    }));
    await page.goto('https://x.com/home');
    await page.evaluate(restoreByPost => {
        const main = document.querySelector('main');
        const action = (name, count = '') =>
            `<button data-testid="${name}" class="native"><svg></svg>${count}</button>`;
        const post = id => `<section><article data-testid="tweet">
            <a href="/example/status/${id}"><time>${id}</time></a>
            <div data-testid="videoPlayer"></div>
            <div role="group">
                <div class="count">${action('reply', 2)}</div>
                <div class="count">${action('retweet', 3)}</div>
                <div class="count">${action('like', 13)}</div>
                <div class="grok"><div>${action('grok')}</div></div>
                ${action('bookmark')}${action('share')}
            </div>
        </article></section>`;
        function layout() {
            let y = 0;
            for (const cell of main.children) {
                cell.style.transform = `translateY(${y}px)`;
                y += cell.offsetHeight;
            }
            main.style.height = y + 'px';
        }
        const observer = new ResizeObserver(layout);
        function render(detailId) {
            observer.disconnect();
            main.classList.toggle('detail', !!detailId);
            main.innerHTML = detailId ? post(detailId) : Array.from({ length: 16 }, (_, i) => post(i + 1)).join('');
            layout();
            for (const cell of main.children) observer.observe(cell);
        }
        history.scrollRestoration = 'manual';
        main.onclick = event => {
            const link = event.target.closest('a');
            if (!link) return;
            event.preventDefault();
            history.replaceState({ y: scrollY, top: link.closest('section').getBoundingClientRect().top }, '');
            history.pushState({}, '', link.href);
            render(link.textContent);
        };
        window.onpopstate = event => {
            render();
            const target = main.children[10];
            if (restoreByPost) scrollBy(0, target.getBoundingClientRect().top - event.state.top);
            else scrollTo(0, event.state.y);
            window.restoredTop = target.getBoundingClientRect().top;
        };
        render();
    }, restoreByPost);
    return page;
}

async function settled(page, count) {
    await page.waitForFunction(n => document.querySelectorAll('.xedl-button').length === n, count);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

test('download button preserves native row and cell heights and centers with Grok', async t => {
    const page = await timeline(t);
    const row = page.locator('[role=group]').first();
    const sizes = () => row.evaluate(el => [el.offsetHeight, el.closest('article').offsetHeight]);
    const native = await sizes();
    await page.addScriptTag({ content: source });
    await settled(page, 16);
    assert.deepEqual(await sizes(), native);
    const centers = await row.locator('svg').evaluateAll(icons => icons.map(icon => {
        const rect = icon.getBoundingClientRect();
        return rect.y + rect.height / 2;
    }));
    assert.equal(centers.length, 7);
    assert.ok(Math.max(...centers) - Math.min(...centers) < 0.5);
    const download = row.locator('.xedl-button');
    const rect = await download.boundingBox();
    assert.equal(rect.height, 32);
    assert.ok(rect.x > (await row.locator('[data-testid=share]').boundingBox()).x + 19);
    await download.click({ button: 'right', position: { x: 16, y: 3 } });
    await page.locator('#x-easy-download-menu').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await download.evaluate(el => document.activeElement === el), true);
});

test('narrow timelines keep native spacing and keyboard access, wide rows recover', async t => {
    const page = await timeline(t);
    await page.setViewportSize({ width: 375, height: 720 });
    const row = page.locator('[role=group]').first();
    await row.locator('[data-testid=like]').evaluate(button => button.lastChild.data = '3.8万');
    const positions = () => row.locator('.native').evaluateAll(els => els.map(el => el.getBoundingClientRect().x));
    const native = await positions();
    await page.addScriptTag({ content: source });
    await settled(page, 16);
    const download = row.locator('.xedl-button');
    assert.deepEqual(await positions(), native);
    const rect = await download.boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width < native[0]);
    await download.press('Shift+F10');
    await page.locator('#x-easy-download-menu').waitFor();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 640, height: 720 });
    await settled(page, 16);
    assert.ok((await download.boundingBox()).x > (await positions()).at(-1));
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    await page.setViewportSize({ width: 375, height: 720 });
    await settled(page, 16);
    const rtl = await download.boundingBox();
    assert.ok(rtl.x > (await positions())[0] && rtl.x + rtl.width <= 375);
    await page.locator('article > a').first().click();
    await settled(page, 1);
    const detail = await page.locator('.xedl-button').boundingBox();
    assert.ok(detail.x >= 0 && detail.x + detail.width <= 375);
});

test('late media and recycled cells do not move the following post or duplicate the button', async t => {
    const page = await timeline(t);
    await page.setViewportSize({ width: 375, height: 720 });
    const first = page.locator('article').first();
    const nextTop = () => page.locator('article').nth(1).evaluate(el => el.getBoundingClientRect().top);
    const original = await nextTop();
    await page.addScriptTag({ content: source });
    await settled(page, 16);
    await first.locator('[data-testid=videoPlayer]').evaluate(el => el.remove());
    await settled(page, 15);
    assert.equal(await first.locator('.xedl-button').count(), 0);
    assert.equal(await nextTop(), original);
    await first.evaluate(article => {
        article.querySelector('a').href = '/example/status/42';
        article.querySelector('[role=group]').insertAdjacentHTML('beforebegin', '<div data-testid="videoPlayer"></div>');
    });
    await settled(page, 16);
    assert.equal(await first.locator('.xedl-button').getAttribute('data-xedl-post'), '42');
    assert.equal(await nextTop(), original);
});

for (const mode of ['scroll offset', 'post anchor']) {
    test(`Back by ${mode} preserves the post before and after reinjection`, async t => {
        const page = await timeline(t, mode === 'post anchor');
        await checkReturn(page);
    });
}

async function checkReturn(page) {
    await page.addScriptTag({ content: source });
    await settled(page, 16);
    const link = page.locator('a[href="/example/status/11"]');
    const top = () => link.evaluate(el => el.closest('section').getBoundingClientRect().top);
    await link.evaluate(el => el.scrollIntoView({ block: 'center' }));
    const start = await top();
    const observed = [];
    for (let i = 0; i < 3; i++) {
        await link.click();
        await settled(page, 1);
        const detailHeight = await page.locator('[role=group]').evaluate(el => el.offsetHeight);
        await page.goBack();
        await settled(page, 16);
        observed.push({ detailHeight, onBack: await page.evaluate(() => window.restoredTop) - start, afterScan: await top() - start });
    }
    assert.deepEqual(observed, Array(3).fill({ detailHeight: 48, onBack: 0, afterScan: 0 }));
}
