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
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 640, height: 720 } });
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
            header { display: flex; align-items: center; height: 20px; margin-bottom: 170px; }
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
            <header><a href="/example/status/${id}"><time>${id}</time></a></header>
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
            // The new X bar has no viewCount. The owner still has tweet.views.
            for (const bar of main.querySelectorAll('[role=group]')) {
                const id = bar.closest('article').querySelector('time').textContent;
                const tweet = { id_str: id, views: { state: 'EnabledWithCount', count: 12345 } };
                bar.__reactFiber$test = { memoizedProps: {}, return: { memoizedProps: { tweet } } };
            }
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
    assert.equal(centers.length, 8);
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
    await page.locator('article header a').first().click();
    await settled(page, 1);
    assert.equal(await page.locator('.xedl-views').count(), 0);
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
    assert.equal(await first.locator('.xedl-views').count(), 0);
    assert.equal(await nextTop(), original);
});

test('views match the visible post, including text, quotes and reposts, without requests', async t => {
    const page = await timeline(t);
    const requests = [];
    page.on('request', request => requests.push(request.url()));
    await page.evaluate(() => {
        window.GM_xmlhttpRequest = () => { window.requested = true; };
        document.documentElement.lang = 'zh-CN';
        const bars = [...document.querySelectorAll('[role=group]')];
        const tweet = i => bars[i].__reactFiber$test.return.memoizedProps.tweet;
        bars[0].closest('article').querySelector('[data-testid=videoPlayer]').remove();
        tweet(0).views.count = '7084';
        tweet(1).quoted_status = { id_str: '99', views: { state: 'EnabledWithCount', count: 777 } };
        tweet(2).id_str = '999';
        tweet(2).retweeted_status = { id_str: '3', views: { state: 'EnabledWithCount', count: 642 } };
        tweet(3).views.count = 0;
        delete tweet(4).views.count;
        tweet(5).views.state = 'Disabled';
        tweet(6).views.count = -1;
        tweet(7).views.count = 'invalid';
        tweet(8).id_str = '100';
        delete bars[9].__reactFiber$test;
        bars[10].insertAdjacentHTML('beforeend', '<a href="/example/status/11/analytics">12K</a>');
        const current = { memoizedProps: {}, return: { memoizedProps: { tweet: {
            id_str: '12', views: { state: 'EnabledWithCount', count: 258 }
        } } } };
        bars[11].__reactFiber$test.alternate = current;
        bars[11].__reactProps$test = current.memoizedProps;
        Object.defineProperty(bars[12], '__reactFiber$test', { get() { throw Error('isolated'); } });
    });
    await page.addScriptTag({ content: source });
    await settled(page, 15);
    const posts = page.locator('article');
    assert.deepEqual(await posts.evaluateAll(els => els.map(el => el.querySelector('.xedl-views')?.textContent ?? null)), [
        '7,084', '1.2万', '642', '0', null, null, null, null, null, null, null, '258', null, '1.2万', '1.2万', '1.2万'
    ]);
    const badge = posts.nth(1).locator('.xedl-views [role=img]');
    assert.equal(await badge.getAttribute('title'), '12,345 次查看');
    assert.equal(await badge.getAttribute('aria-label'), '12,345 次查看');
    assert.equal(await posts.first().locator('.xedl-button').count(), 0);
    assert.equal(await page.evaluate(() => !!window.requested), false);
    assert.deepEqual(requests, []);
});

test('view counts follow timestamp changes, move on resize and can be turned off', async t => {
    const page = await timeline(t);
    await page.evaluate(() => {
        window.dayjs = () => ({ isValid: () => false });
        window.GM_registerMenuCommand = (name, handler) => {
            if (name.endsWith('Open settings')) window.showSettings = handler;
        };
    });
    const first = page.locator('article').first();
    const height = () => first.evaluate(el => el.offsetHeight);
    const original = await height();
    await page.addScriptTag({ content: source });
    await settled(page, 16);
    const badge = first.locator('.xedl-views');
    assert.equal(await badge.textContent(), '12.3K');
    assert.equal(await badge.evaluate(el => el.previousElementSibling.querySelector('button').dataset.testid), 'like');
    await page.setViewportSize({ width: 390, height: 720 });
    await first.locator('header .xedl-views').waitFor({ state: 'attached' });
    assert.equal(await height(), original);
    await first.evaluate(article => { article.querySelector('a').href = '/example/status/111'; });
    await badge.waitFor({ state: 'detached' });
    await first.evaluate(article => {
        const tweet = article.querySelector('[role=group]').__reactFiber$test.return.memoizedProps.tweet;
        tweet.id_str = '112';
        tweet.views.count = 902;
        article.querySelector('a').href = '/example/status/112';
    });
    await first.locator('header .xedl-views').waitFor({ state: 'attached' });
    assert.equal(await badge.textContent(), '902');
    await page.setViewportSize({ width: 640, height: 720 });
    await first.locator('[role=group] .xedl-views').waitFor({ state: 'attached' });
    await page.evaluate(() => window.showSettings());
    await page.locator('#x-easy-download-modal-views').uncheck();
    await page.locator('#x-easy-download-modal-save').click();
    assert.equal(await page.locator('.xedl-views').count(), 0);
    assert.equal(await page.locator('.xedl-button').count(), 16);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('x-easy-download:config')).showViewCounts), false);
    await page.evaluate(() => window.showSettings());
    await page.locator('#x-easy-download-modal-restore').click();
    await page.locator('#x-easy-download-modal-save').click();
    await settled(page, 16);
    assert.equal(await page.locator('.xedl-views').count(), 16);
    assert.equal(await height(), original);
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
        assert.equal(await page.locator('.xedl-views').count(), 0);
        const detailHeight = await page.locator('[role=group]').evaluate(el => el.offsetHeight);
        await page.goBack();
        await settled(page, 16);
        assert.equal(await page.locator('.xedl-views').count(), 16);
        observed.push({ detailHeight, onBack: await page.evaluate(() => window.restoredTop) - start, afterScan: await top() - start });
    }
    assert.deepEqual(observed, Array(3).fill({ detailHeight: 48, onBack: 0, afterScan: 0 }));
}
