import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../X easy Media Downloader.user.js', import.meta.url), 'utf8');

// Execute the production functions in their actual closure, stopping before startup.
// Network access and userscript downloads are never available to this harness.
function harness(gmRequest = () => { throw new Error('Unexpected request'); }, globals = {}) {
    const startup = '    init().catch(error => {';
    assert.equal(source.split(startup).length, 2, 'Expected one bootstrap seam');
    const context = {
        URL, Blob, setTimeout, clearTimeout,
        navigator: { userAgent: 'test', language: 'en' },
        location: { hostname: 'x.com', pathname: '/test/status/123', href: 'https://x.com/test/status/123' },
        localStorage: { getItem: () => null },
        document: { cookie: '', documentElement: { lang: 'en' } },
        console: { warn() {}, error() {} },
        GM_xmlhttpRequest: gmRequest, ...globals,
    };
    vm.runInNewContext(source.replace(startup,
        `    globalThis.core = { getLangCode, parseTweetIdentifiers, collectDomMedia, collectGraphMedia, pickBestVideoVariant, resolveMedia, collectVisibleBatchMediaItems, collectBatchMediaItemsDuringScroll, historyState, buildFilename, fetchMediaBlob, getErrorMessage, saveZipParts, state };\n    return;\n${startup}`), context);
    return context.core;
}

const payload = media => ({ data: { tweetResult: { result: { legacy: { extended_entities: { media } } } } } });
const gif = {
    type: 'animated_gif', media_url_https: 'https://pbs.twimg.com/tweet_video_thumb/AbCd.jpg',
    video_info: { variants: [{ content_type: 'video/mp4', url: 'https://video.twimg.com/tweet_video/AbCd.mp4' }] },
};

test('GraphQL retains GIF MP4 variants that do not declare bitrate', () => {
    const core = harness();
    const items = core.collectGraphMedia(payload([gif]));
    assert.equal(items.length, 1);
    assert.equal(items[0].url, gif.video_info.variants[0].url);
    assert.equal(items[0].typeLabel, 'gif');
});

test('GraphQL still selects the highest-bitrate MP4 and ignores HLS', () => {
    const core = harness();
    const best = core.pickBestVideoVariant({ video_info: { variants: [
        { content_type: 'application/x-mpegURL', url: 'playlist.m3u8', bitrate: 9000000 },
        { content_type: 'video/mp4', url: 'low.mp4', bitrate: 256000 },
        { content_type: 'video/mp4', url: 'high.mp4', bitrate: 2176000 },
    ] } });
    assert.equal(best.url, 'high.mp4');
    assert.equal(core.pickBestVideoVariant({ video_info: { variants: [] } }), null);
});

test('DOM GIF thumbnail extensions are replaced when deriving the MP4 address', () => {
    const core = harness();
    for (const src of [
        'https://pbs.twimg.com/tweet_video_thumb/AbCd.jpg',
        'https://pbs.twimg.com/tweet_video_thumb/AbCd.jpg?name=small',
        'https://pbs.twimg.com/tweet_video_thumb/AbCd?format=jpg&name=small',
    ]) {
        const article = { querySelectorAll: selector => selector === 'img[src]' ? [{ src }] : [] };
        const items = core.collectDomMedia(article).gifs;
        assert.equal(items.length, 1);
        assert.equal(items[0].url, 'https://video.twimg.com/tweet_video/AbCd.mp4', src);
    }
});

test('a transient GraphQL failure can be retried instead of caching an empty result', async () => {
    let requests = 0;
    const core = harness(options => {
        requests++;
        if (requests === 1) options.onerror(new Error('offline'));
        else options.onload({ status: 200, response: payload([gif]) });
    });
    const article = { querySelectorAll: () => [] };
    const context = { postId: '123' };
    await assert.rejects(core.resolveMedia(context, article), /offline/);
    const retried = await core.resolveMedia(context, article);
    assert.equal(requests, 2, 'User retry must make another GraphQL attempt');
    assert.equal(retried.length, 1);
    await core.resolveMedia(context, article);
    assert.equal(requests, 2, 'Successful results should still be cached');
});

const post = { postId: '123', userId: 'demo' };
const emptyArticle = { querySelectorAll: () => [] };
const photoNode = id => ({
    src: `https://pbs.twimg.com/media/${id}?format=jpg&name=small`,
    closest: selector => selector.includes('/photo/') ? {} : null,
});
function domArticle(photos, player = false) {
    return { querySelectorAll(selector) {
        if (selector.startsWith('img[')) return photos;
        return player ? [emptyArticle] : [];
    } };
}

for (const bad of [{ errors: [{ message: 'temporary' }] }, { data: {} },
    { data: { tweetResult: { result: { __typename: 'TweetUnavailable' } } } }]) {
    test('retries HTTP 200 with ' + JSON.stringify(bad), async () => {
        let count = 0;
        const core = harness(o => o.onload({ status: 200, response: ++count === 1 ? bad : payload([gif]) }));
        await assert.rejects(core.resolveMedia(post, null), /GraphQL/);
        assert.equal((await core.resolveMedia(post, null))[0].typeLabel, 'gif');
        assert.equal(count, 2);
    });
}

test('click rereads photos after hover and keeps single-post filename indexes', async () => {
    const core = harness();
    const photos = [photoNode('A')];
    const article = domArticle(photos);
    assert.equal((await core.resolveMedia(post, article)).length, 1);
    photos.push(photoNode('B'));
    const items = await core.resolveMedia(post, article);
    assert.equal(items.length, 2);
    assert.match(core.buildFilename(post, items[1], 1, 2), /-2\.jpg$/);
});

test('mixed post merges DOM and API renditions in original API order', async () => {
    const graphPhoto = { type: 'photo', media_url_https: 'https://pbs.twimg.com/media/A.jpg', original_info: { width: 1800 } };
    const core = harness(o => o.onload({ status: 200, response: payload([gif, graphPhoto]) }));
    const result = await core.resolveMedia(post, domArticle([photoNode('A'), photoNode('B')], true));
    assert.deepEqual(Array.from(result, item => item.typeLabel), ['gif', 'photo', 'photo']);
    assert.equal(result[1].width, 1800);
    assert.equal(new URL(result[1].url).searchParams.get('name'), 'orig');
});

test('a partial fallback is usable and missing video is resolved on retry', async () => {
    let calls = 0, warnings = 0;
    const core = harness(o => o.onload({ status: 200, response: ++calls === 1 ? payload([]) : payload([gif]) }));
    const article = domArticle([photoNode('A')], true);
    assert.equal((await core.resolveMedia(post, article, () => warnings++)).length, 1);
    assert.equal(warnings, 1);
    assert.equal((await core.resolveMedia(post, article)).length, 2);
    assert.equal(calls, 2);
});

test('profile collection ignores sidebars, foreign authors and changing routes', async () => {
    const location = { pathname: '/Demo/media', hostname: 'x.com' };
    const image = (id, author, sidebar = false, inGrid = true) => ({
        ...photoNode(id),
        closest(selector) {
            if (selector.startsWith('[data-testid="mediaGrid"]')) return inGrid;
            if (selector.startsWith('aside')) return sidebar;
            return { href: `https://x.com/${author}/status/123/photo/1` };
        },
    });
    const images = [image('A', 'demo'), image('B', 'other'), image('C', 'demo', true), image('D', 'demo', false, false)];
    const mainColumn = { querySelectorAll: () => images };
    const core = harness(undefined, {
        location, document: { querySelector: selector => selector.includes('primaryColumn') ? mainColumn : null, documentElement: { lang: 'en' } },
        window: { scrollBy() { location.pathname = '/other/media'; } }, setTimeout: callback => callback(),
    });
    const job = { profile: 'demo' };
    const toast = { update() {} };
    assert.equal(core.collectVisibleBatchMediaItems().length, 1);
    assert.equal((await core.collectBatchMediaItemsDuringScroll(toast, { ...job, finish: true })).length, 1);
    assert.equal(await core.collectBatchMediaItemsDuringScroll(toast, job), null);
});

test('legacy post history remains readable alongside partial media history', () => {
    const core = harness();
    core.state.historyCache.set('123', { mediaCount: 2 });
    assert.equal(core.historyState('123'), 'done');
    core.state.historyCache.set('123', { mediaKeys: ['photo:A'], complete: false });
    assert.equal(core.historyState('123'), 'partial');
});

test('a media transfer making progress can finish beyond the old 30-second deadline', async ({ mock }) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const media = new Blob(['video']);
    const core = harness(o => {
        let finished = false;
        // This Tampermonkey version times out immediately for an explicit zero.
        if ('timeout' in o) setTimeout(() => { finished = true; o.ontimeout({}); }, o.timeout);
        setTimeout(() => { if (!finished) o.onprogress?.({ loaded: 4 }); }, 24000);
        setTimeout(() => { if (!finished) o.onload({ status: 200, response: media }); }, 45000);
    });
    const result = core.fetchMediaBlob('https://video.twimg.com/test.mp4');
    mock.timers.tick(45000);
    assert.equal(await result, media);
});

test('a stalled media transfer aborts once and reports a timeout instead of an object', async ({ mock }) => {
    mock.timers.enable({ apis: ['setTimeout'] });
    let aborts = 0;
    let request;
    const core = harness(o => {
        request = o;
        if (o.timeout) setTimeout(() => o.ontimeout({}), o.timeout);
        return { abort() { aborts++; o.onabort({}); } };
    });
    const result = core.fetchMediaBlob('https://video.twimg.com/test.mp4').catch(core.getErrorMessage);
    mock.timers.tick(40000);
    request.onprogress?.({ loaded: 1 });
    mock.timers.tick(80000);
    assert.equal(aborts, 0);
    request.onprogress?.({ loaded: 1 });
    mock.timers.tick(40000);
    assert.equal(await result, 'Request timed out');
    assert.equal(aborts, 1);
});

test('Tampermonkey can report a transport timeout through onerror as HTTP 408', async () => {
    let requests = 0;
    const core = harness(o => {
        requests++;
        o.onerror({ status: 408, statusText: 'Failed to fetch' });
    });
    const result = core.fetchMediaBlob('https://video.twimg.com/test.mp4').catch(core.getErrorMessage);
    assert.equal(await result, 'Request timed out');
    assert.equal(requests, 2, 'Retry once, then report the timeout');
});

test('one retry can recover when Tampermonkey times out before receiving media bytes', async () => {
    let requests = 0;
    const media = new Blob(['video']);
    const core = harness(o => {
        if (++requests === 1) o.onerror({ status: 408, statusText: 'Failed to fetch' });
        else o.onload({ status: 200, response: media });
    });
    assert.equal(await core.fetchMediaBlob('https://video.twimg.com/test.mp4'), media);
    assert.equal(requests, 2);
});

test('ZIP limit splits only between files and records only handed-off parts', async () => {
    const handedOff = [], saved = [], entries = [];
    const urls = ['a', 'b', 'failed', 'large'];
    const core = harness(o => {
        if (o.url === 'failed') return o.onerror(new Error('temporary failure'));
        const blob = new Blob([o.url]);
        // Exercise the production byte cutoff without allocating large buffers in CI.
        Object.defineProperty(blob, 'size', { value: (o.url === 'large' ? 70 : 32) * 1024 * 1024 });
        o.onload({ status: 200, response: blob });
    }, {
        document: { documentElement: { lang: 'en' }, body: { appendChild() {} },
            createElement: () => ({ click() { handedOff.push(this.download); }, remove() {} }) },
        window: { setTimeout: fn => fn() },
        fflate: { zip(files, options, done) { entries.push(Object.keys(files)); done(null, new Uint8Array()); } },
    });
    const failed = await core.saveZipParts(urls.map(url => ({ url })), 'demo.zip', item => item.url,
        { update() {} }, items => saved.push(...Array.from(items, item => item.url)), () => {});
    assert.equal(failed, 1);
    assert.deepEqual(handedOff, ['demo-part-01.zip', 'demo-part-02.zip']);
    assert.deepEqual(entries, [['a', 'b'], ['large']]);
    assert.deepEqual(saved, ['a', 'b', 'large']);
});

test('resolved media cache stays bounded and concurrent requests share the same response', async () => {
    let requests = 0;
    const core = harness(o => {
        requests++;
        queueMicrotask(() => o.onload({ status: 200, response: payload([gif]) }));
    });
    await Promise.all([core.resolveMedia(post, null), core.resolveMedia(post, null)]);
    assert.equal(requests, 1);
    for (let i = 0; i < 130; i++) await core.resolveMedia({ postId: 'extra' + i }, null);
    assert.equal(core.state.graphRequests.size, 0);
    assert.equal(core.state.graphCache.size, 128);
    assert.equal(core.state.graphCache.has(post.postId), false);
    assert.equal(core.state.graphCache.get('extra129')[0].typeLabel, 'gif');
    await core.resolveMedia(post, null);
    assert.equal(requests, 132);
});

const videoMedia = {
    type: 'video',
    media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/999/pu/img/thumb.jpg',
    video_info: {
        variants: [
            { content_type: 'video/mp4', url: 'https://video.twimg.com/ext_tw_video/999/pu/vid/1280x720/clip.mp4', bitrate: 2176000 },
        ],
    },
};

test('language detection falls back to Chinese browser locale when X page lang is English', () => {
    const zhBrowser = harness(undefined, {
        navigator: { userAgent: 'test', language: 'zh-CN', languages: ['zh-CN', 'en-US'] },
        document: { cookie: '', documentElement: { lang: 'en' } },
    });
    assert.equal(zhBrowser.getLangCode(), 'zh-CN');

    const enBrowser = harness(undefined, {
        navigator: { userAgent: 'test', language: 'en-US', languages: ['en-US'] },
        document: { cookie: '', documentElement: { lang: 'en' } },
    });
    assert.equal(enBrowser.getLangCode(), 'en');
});

test('parseTweetIdentifiers recognizes /i/web/status and /i/status URLs', () => {
    const core = harness();
    assert.deepEqual({ ...core.parseTweetIdentifiers('https://x.com/i/web/status/1900001') }, { userId: '', postId: '1900001' });
    assert.deepEqual({ ...core.parseTweetIdentifiers('https://x.com/i/status/1900002') }, { userId: '', postId: '1900002' });
});

test('quote tweet resolves video from quoted_status_result wrapped in TweetWithVisibilityResults', async () => {
    let calls = 0;
    const core = harness(o => {
        calls++;
        o.onload({
            status: 200,
            response: {
                data: {
                    tweetResult: {
                        result: {
                            legacy: { quoted_status_id_str: '456' },
                            quoted_status_result: {
                                result: {
                                    __typename: 'TweetWithVisibilityResults',
                                    tweet: { legacy: { extended_entities: { media: [videoMedia] } } },
                                },
                            },
                        },
                    },
                },
            },
        });
    });
    const article = domArticle([], true);
    const items = await core.resolveMedia(post, article);
    assert.equal(calls, 1);
    assert.equal(items.length, 1);
    assert.equal(items[0].typeLabel, 'video');
    assert.equal(items[0].url, videoMedia.video_info.variants[0].url);
});

test('retweet and retweet-of-quote resolve media from retweeted_status_result', () => {
    const core = harness();
    const rtOfQuote = {
        data: {
            tweetResult: {
                result: {
                    legacy: {
                        retweeted_status_result: {
                            result: {
                                legacy: {},
                                quoted_status_result: {
                                    result: { legacy: { extended_entities: { media: [videoMedia] } } },
                                },
                            },
                        },
                    },
                },
            },
        },
    };
    const items = core.collectGraphMedia(rtOfQuote);
    assert.equal(items.length, 1);
    assert.equal(items[0].typeLabel, 'video');
});

test('quote tweet falls back to quoted_status_id_str when quoted_status_result is missing', async () => {
    const requestedIds = [];
    const core = harness(o => {
        const match = decodeURI(o.url).match(/"tweetId":"(\d+)"/);
        const id = match?.[1];
        requestedIds.push(id);
        if (id === '123') {
            o.onload({
                status: 200,
                response: { data: { tweetResult: { result: { legacy: { quoted_status_id_str: '456' } } } } },
            });
        } else {
            o.onload({ status: 200, response: payload([videoMedia]) });
        }
    });
    const items = await core.resolveMedia(post, domArticle([], true));
    assert.deepEqual(requestedIds, ['123', '456']);
    assert.equal(items.length, 1);
    assert.equal(items[0].typeLabel, 'video');
});

test('outer photo plus quoted video resolves both without partial warning', async () => {
    let warnings = 0;
    const outerPhoto = { type: 'photo', media_url_https: 'https://pbs.twimg.com/media/OuterA.jpg', original_info: { width: 1200 } };
    const core = harness(o => {
        o.onload({
            status: 200,
            response: {
                data: {
                    tweetResult: {
                        result: {
                            legacy: { extended_entities: { media: [outerPhoto] } },
                            quoted_status_result: {
                                result: { legacy: { extended_entities: { media: [videoMedia] } } },
                            },
                        },
                    },
                },
            },
        });
    });
    const items = await core.resolveMedia(post, domArticle([photoNode('OuterA')], true), () => warnings++);
    assert.equal(warnings, 0);
    assert.deepEqual(Array.from(items, i => i.typeLabel), ['photo', 'video']);
});

test('DOM quote status link acts as fallback when outer tweet API returns no media', async () => {
    const requestedIds = [];
    const core = harness(o => {
        const match = decodeURI(o.url).match(/"tweetId":"(\d+)"/);
        const id = match?.[1];
        requestedIds.push(id);
        if (id === '123') {
            o.onload({ status: 200, response: { data: { tweetResult: { result: { legacy: {} } } } } });
        } else {
            o.onload({ status: 200, response: payload([videoMedia]) });
        }
    });
    const article = {
        querySelectorAll(selector) {
            if (selector === 'a[href*="/status/"]') return [{ href: 'https://x.com/quoted_author/status/789' }];
            if (selector === 'div[data-testid="videoPlayer"]') return [emptyArticle];
            return [];
        },
    };
    const items = await core.resolveMedia(post, article);
    assert.deepEqual(requestedIds, ['123', '789']);
    assert.equal(items.length, 1);
    assert.equal(items[0].typeLabel, 'video');
});
