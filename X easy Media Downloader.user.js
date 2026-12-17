// ==UserScript==
// @name         X easy Media Downloader
// @name:en      X easy Media Downloader
// @name:zh-CN   X easy Media Downloader
// @name:zh-TW   X easy Media Downloader
// @description  Save X/Twitter photos, videos and GIFs, resume individual items, customize filenames, export profile photos as ZIP archives and see view counts in the timeline.
// @description:en Save X/Twitter photos, videos and GIFs, resume individual items, customize filenames, export profile photos as ZIP archives and see view counts in the timeline.
// @description:zh-CN 保存 X/Twitter 帖子中的图片、视频和 GIF，支持按项续下、自定义文件名和个人主页图片打包为 ZIP。可直接在时间线查看浏览量。
// @description:zh-TW 儲存 X/Twitter 貼文的圖片、影片與 GIF，接續下載尚未儲存的項目，自訂檔名，將個人頁面圖片打包為 ZIP，並在時間軸上查看瀏覽次數。
// @version      1.5.0
// @author       Fishknowsss
// @namespace    https://greasyfork.org/users/1441951
// @homepageURL  https://github.com/fishknowsss/x-easy-media-downloader
// @supportURL   https://github.com/fishknowsss/x-easy-media-downloader/issues
// @license      MIT
// @match        https://twitter.com/*
// @match        https://x.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=twitter.com
// @require      https://cdn.jsdelivr.net/npm/fflate@0.8.2/umd/index.min.js
// @require      https://cdn.jsdelivr.net/npm/dayjs@1.11.13/dayjs.min.js
// @connect      twitter.com
// @connect      x.com
// @connect      pbs.twimg.com
// @connect      video.twimg.com
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// @downloadURL https://raw.githubusercontent.com/fishknowsss/x-easy-media-downloader/main/X%20easy%20Media%20Downloader.user.js
// @updateURL https://raw.githubusercontent.com/fishknowsss/x-easy-media-downloader/main/X%20easy%20Media%20Downloader.user.js
// ==/UserScript==

/* Solid Glass material adapted from DeepLethe.
MIT License

Copyright (c) 2026 DeepLethe

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

/* jshint esversion: 11 */

(function () {
    'use strict';

    const SCRIPT_ID = 'x-easy-download';
    const STYLE_ID = `${SCRIPT_ID}-style`;
    const MODAL_ID = `${SCRIPT_ID}-modal`;
    const FLOATING_BUTTON_ID = `${SCRIPT_ID}-floating-button`;
    const BATCH_FLOATING_BUTTON_ID = `${SCRIPT_ID}-batch-floating-button`;
    const TOAST_CONTAINER_ID = `${SCRIPT_ID}-toasts`;
    const CONFIG_STORAGE_KEY = `${SCRIPT_ID}:config`;
    const DB_NAME = 'XEasyDownloadHistoryDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'history';
    const BATCH_SCROLL_IDLE_LIMIT = 5;
    const BATCH_SCROLL_DELAY = 2000;
    const ZIP_PART_BYTES = 64 * 1024 * 1024;
    const PARALLEL_PHOTOS = 3;
    const MEDIA_IDLE_TIMEOUT_MS = 120000;

    const GRAPHQL = {
        queryId: 'zAz9764BcLZOJ0JU2wrd1A',
        operationName: 'TweetResultByRestId',
        authorization: 'Bearer AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA',
        features: {
            creator_subscriptions_tweet_preview_api_enabled: true,
            premium_content_api_read_enabled: false,
            communities_web_enable_tweet_community_results_fetch: true,
            c9s_tweet_anatomy_moderator_badge_enabled: true,
            responsive_web_grok_analyze_button_fetch_trends_enabled: false,
            responsive_web_grok_analyze_post_followups_enabled: false,
            responsive_web_jetfuel_frame: false,
            responsive_web_grok_share_attachment_enabled: true,
            articles_preview_enabled: true,
            responsive_web_edit_tweet_api_enabled: true,
            graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
            view_counts_everywhere_api_enabled: true,
            longform_notetweets_consumption_enabled: true,
            responsive_web_twitter_article_tweet_consumption_enabled: true,
            tweet_awards_web_tipping_enabled: false,
            responsive_web_grok_show_grok_translated_post: false,
            responsive_web_grok_analysis_button_from_backend: false,
            creator_subscriptions_quote_tweet_preview_enabled: false,
            freedom_of_speech_not_reach_fetch_enabled: true,
            standardized_nudges_misinfo: true,
            tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
            longform_notetweets_rich_text_read_enabled: true,
            longform_notetweets_inline_media_enabled: true,
            profile_label_improvements_pcf_label_in_post_enabled: true,
            rweb_tipjar_consumption_enabled: true,
            verified_phone_label_enabled: false,
            responsive_web_grok_image_annotation_enabled: true,
            responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
            responsive_web_graphql_timeline_navigation_enabled: true,
            responsive_web_enhance_cards_enabled: false
        },
        fieldToggles: {
            withArticleRichContentState: true,
            withArticlePlainText: false,
            withGrokAnalyze: false,
            withDisallowedReplyControls: false
        }
    };

    const LEGACY_DEFAULT_FILENAME_TEMPLATE = 'twitter_{user-name}(@{user-id})_{post-time}_{post-id}_{media-type}';
    const DEFAULT_FILENAME_TEMPLATE = 'X_{user-name}(@{user-id})_{post-time}';
    const DEFAULT_BATCH_ZIP_TEMPLATE = 'X_{user-name}(@{user-id})';

    const DEFAULT_CONFIG = Object.freeze({
        filenameTemplate: DEFAULT_FILENAME_TEMPLATE,
        batchZipTemplate: DEFAULT_BATCH_ZIP_TEMPLATE,
        rememberHistory: true,
        showViewCounts: true,
        zipOnMobile: true
    });

    const LANG = {
        'zh-CN': {
            button: { idle: '下载媒体', loading: '下载中', partial: '已下载部分媒体', done: '已下载', failed: '下载失败' },
            menu: {
                openSettings: 'X_easyDownload: 打开设置',
                openHistory: 'X_easyDownload: 下载记录',
                clearHistory: 'X_easyDownload: 清空下载历史'
            },
            contextMenu: { label: '下载操作', history: '下载记录', settings: '设置' },
            activity: {
                title: '下载记录', all: '全部', failed: '失败', close: '关闭', loading: '正在读取下载记录…',
                empty: '还没有下载记录', noFailures: '没有失败记录', disabled: '本地下载历史已关闭', readFailed: '无法读取本地下载记录',
                complete: '已交给浏览器', partial: '已提交部分文件', failedStatus: '下载失败', original: '查看原帖', profile: '查看媒体页',
                post: '帖子媒体', batch: '批量下载', detailsLink: '查看失败记录',
                files: '个文件', skipped: '个文件失败', resolve: '解析媒体', transfer: '获取文件', collect: '采集媒体',
                timeout: '请求超时', network: '网络请求失败', aborted: '请求已中断', missing: '未能解析全部媒体', other: '操作失败',
                search: '搜索昵称、账号或帖子 ID', noMatches: '没有匹配的记录', more: '显示更多',
                invalid: '服务器未返回有效的媒体文件', pack: '打包 ZIP',
                summary: '记录保存在当前浏览器。文件是否已保存，请查看浏览器的下载内容。'
            },
            modal: {
                title: '下载设置',
                template: '文件名模板',

                rememberHistory: '记录本地下载历史',
                showViewCounts: '在时间线显示浏览量',
                zipOnMobile: '移动端多媒体打包为 ZIP',
                preview: '文件名预览',
                restore: '恢复默认',
                clearHistory: '清空历史',
                cancel: '取消',
                save: '保存'
            },
            picker: {
                title: '选择媒体',
                mediaTitle: '媒体列表',
                cancel: '取消',
                confirm: '开始下载',
                zip: '打包为 ZIP', selectAll: '全选', clearAll: '清空选择', unsaved: '只选未下载',
                selectNone: '至少选择一个媒体文件',
                singleVideo: '视频',
                singleGif: 'GIF',
                singlePhoto: '图片'
            },
            toast: {
                region: '下载通知', waiting: '等待响应…', cancelNotice: '已取消下载', failed: '下载失败',
                noMedia: '当前推文没有可下载媒体',
                resolving: '正在解析媒体资源…',
                downloading: '开始下载',
                downloadDone: '文件已交给浏览器',
                retry: '重试失败项', resume: '下载剩余项',
                busy: '该下载任务正在进行中', rateLimit: '请求过于频繁，请稍后重试（429）',
                downloadFailed: '下载失败，请稍后重试',
                settingsSaved: '设置已保存',
                historyCleared: '下载历史已清空',
                historyDisabled: '本地历史已关闭',
                historyFailed: '本地历史未能保存，本页仍可继续下载',
                graphFailed: '部分媒体解析失败，请重试',
                missingTweet: '当前页面未找到可识别的推文',
                pickerNeedSelection: '请先选择要下载的媒体'
            }
        },
        en: {
            button: { idle: 'Download media', loading: 'Downloading', partial: 'Partially downloaded', done: 'Downloaded', failed: 'Download failed' },
            menu: {
                openSettings: 'X_easyDownload: Open settings',
                openHistory: 'X_easyDownload: Download history',
                clearHistory: 'X_easyDownload: Clear download history'
            },
            contextMenu: { label: 'Download actions', history: 'Download history', settings: 'Settings' },
            activity: {
                title: 'Download history', all: 'All', failed: 'Failed', close: 'Close', loading: 'Loading download history…',
                empty: 'No downloads yet', noFailures: 'No failed downloads', disabled: 'Local download history is turned off', readFailed: 'Could not read download history',
                complete: 'Sent to browser', partial: 'Some files sent', failedStatus: 'Download failed', original: 'View post', profile: 'View media page',
                post: 'Post media', batch: 'Batch download', detailsLink: 'View failure history',
                files: 'files', skipped: 'files failed', resolve: 'Resolve media', transfer: 'Fetch files', collect: 'Collect media',
                timeout: 'Request timed out', network: 'Network request failed', aborted: 'Request aborted', missing: 'Could not resolve all media', other: 'Operation failed',
                search: 'Search by name, handle or post ID', noMatches: 'No matching downloads', more: 'Show more',
                invalid: 'The server did not return a valid media file', pack: 'Create ZIP',
                summary: 'History stays in this browser. Check your browser downloads to see whether files were saved.'
            },
            modal: {
                title: 'Download settings',
                template: 'File name template',

                rememberHistory: 'Remember local download history',
                showViewCounts: 'Show view counts in the timeline',
                zipOnMobile: 'Package multi-media downloads as ZIP on mobile',
                preview: 'Preview',
                restore: 'Restore defaults',
                clearHistory: 'Clear history',
                cancel: 'Cancel',
                save: 'Save'
            },
            picker: {
                title: 'Choose media',
                mediaTitle: 'Media',
                cancel: 'Cancel',
                confirm: 'Download',
                zip: 'ZIP', selectAll: 'Select all', clearAll: 'Clear selection', unsaved: 'Select unsaved',
                selectNone: 'Select at least one media item',
                singleVideo: 'Video',
                singleGif: 'GIF',
                singlePhoto: 'Photo'
            },
            toast: {
                region: 'Download notifications', waiting: 'Waiting for data…', cancelNotice: 'Download canceled', failed: 'Download failed',
                noMedia: 'No downloadable media found for this tweet',
                resolving: 'Resolving media…',
                downloading: 'Starting download',
                downloadDone: 'Sent to browser',
                retry: 'Retry', resume: 'Download remaining',
                busy: 'This download is already in progress', rateLimit: 'Too many requests. Try again later (429).',
                downloadFailed: 'Download failed. Try again later.',
                settingsSaved: 'Settings saved',
                historyCleared: 'Download history cleared',
                historyDisabled: 'Local history disabled',
                historyFailed: 'History could not be saved. Downloads remain available.',
                graphFailed: 'Could not resolve all media. Please retry.',
                missingTweet: 'No recognizable tweet found on this page',
                pickerNeedSelection: 'Select at least one media item before downloading'
            }
        }
    };

    const state = {
        config: loadConfig(),
        dbPromise: null,
        historyCache: new Map(),
        graphCache: new Map(),
        graphRequests: new Map(),
        activePosts: new Set(),
        collection: null,
        processingScheduled: false,
        refreshAll: false,
        dirtyArticles: new Set()
    };

    const isMobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent);
    const host = location.hostname;

    function getLangCode() {
        const pageLang = document.documentElement?.lang?.toLowerCase() || '';
        if (pageLang.startsWith('zh')) return 'zh-CN';
        const browserLangs = Array.isArray(navigator.languages) && navigator.languages.length
            ? navigator.languages
            : [navigator.language];
        if (browserLangs.some(lang => String(lang || '').toLowerCase().startsWith('zh'))) return 'zh-CN';
        return 'en';
    }

    function t(path) {
        const langCode = getLangCode();
        const source = LANG[langCode] || LANG.en;
        const fallback = LANG.en;
        const fromSource = path.split('.').reduce((value, key) => value && value[key], source);
        const value = fromSource || path.split('.').reduce((value, key) => value && value[key], fallback) || path;
        return typeof value === 'string' ? value.replace(/X_easyDownload/g, 'X easy Media Downloader') : value;
    }

    function getBatchButtonText(stateName) {
        if (getLangCode() === 'zh-CN') {
            return {
                idle: '批量下载',
                loading: '批量处理中',
                partial: '已提交部分文件',
                done: '批量已完成',
                failed: '批量失败'
            }[stateName] || '批量下载';
        }
        return {
            idle: 'Batch download',
            loading: 'Batch downloading',
            partial: 'Some files sent',
            done: 'Batch ready',
            failed: 'Batch failed'
        }[stateName] || 'Batch download';
    }

    function getPickerText(namespace, key) {
        if (namespace !== 'batchPicker') return t(`picker.${key}`);
        if (getLangCode() === 'zh-CN') {
            return {
                title: '选择图片',
                mediaTitle: '已采集媒体',
                cancel: '取消',
                confirm: '下载 ZIP'
            }[key] || '';
        }
        return {
            title: 'Choose photos',
            mediaTitle: 'Collected media',
            cancel: 'Cancel',
            confirm: 'Download ZIP'
        }[key] || '';
    }

    function getBatchCollectMessage(count) {
        return getLangCode() === 'zh-CN'
            ? `已采集 ${count} 张图片`
            : `${count} ${count === 1 ? 'photo' : 'photos'} collected`;
    }

    function getBatchPickerStatsText(tweetCount, mediaCount) {
        return getLangCode() === 'zh-CN'
            ? `${tweetCount} 条帖子，${mediaCount} 张图片`
            : `${tweetCount} ${tweetCount === 1 ? 'post' : 'posts'}, ${mediaCount} ${mediaCount === 1 ? 'photo' : 'photos'}`;
    }

    function getBatchEmptyMessage() {
        return getLangCode() === 'zh-CN'
            ? '当前媒体页没有可下载媒体'
            : 'No downloadable media found on this media page';
    }

    function getBatchZipModalText(key) {
        if (getLangCode() === 'zh-CN') {
            return {
                title: '媒体页 ZIP 文件名',
                template: 'ZIP 文件名模板',

                preview: '预览',
                restore: '恢复默认',
                cancel: '取消',
                save: '保存',
                saved: 'ZIP 模板已保存'
            }[key] || '';
        }
        return {
            title: 'Media page ZIP filename',
            template: 'ZIP filename template',

            preview: 'Preview',
            restore: 'Restore defaults',
            cancel: 'Cancel',
            save: 'Save',
            saved: 'ZIP template saved'
        }[key] || '';
    }

    function renderBatchZipTemplate(template, sample) {
        const tokens = {
            'user-id': sanitizeFilenamePart(sample.userId || ''),
            'user-name': sanitizeFilenamePart(sample.userName || '')
        };

        let body = String(template || DEFAULT_BATCH_ZIP_TEMPLATE).replace(/\{([^}]+)\}/g, (match, token) => {
            const value = tokens[token];
            return value === undefined ? '' : value;
        });

        body = sanitizeFilenamePart(body)
            .replace(/_+/g, '_')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/[._\-\s]+$/g, '');

        if (!body) {
            body = `X_${sanitizeFilenamePart(sample.userId || 'profile')}`;
        }

        return `${body.replace(/\.zip$/i, '') || 'X'}.zip`;
    }

    function loadConfig() {
        try {
            const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
            if (!raw) return { ...DEFAULT_CONFIG };
            const parsed = { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
            if (!parsed.filenameTemplate || parsed.filenameTemplate === LEGACY_DEFAULT_FILENAME_TEMPLATE) {
                parsed.filenameTemplate = DEFAULT_FILENAME_TEMPLATE;
            }
            if (!parsed.batchZipTemplate) {
                parsed.batchZipTemplate = DEFAULT_BATCH_ZIP_TEMPLATE;
            }
            return parsed;
        } catch (error) {
            console.warn(`${SCRIPT_ID}: failed to load config`, error);
            return { ...DEFAULT_CONFIG };
        }
    }

    function saveConfig(nextConfig) {
        state.config = { ...DEFAULT_CONFIG, ...nextConfig };
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(state.config));
    }

    function sanitizeFilenamePart(value) {
        return String(value ?? '')
            .replace(/[\\/:*?"<>|]+/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sleep(ms, signal) {
        return new Promise(resolve => {
            if (signal?.aborted) return resolve();
            const timer = setTimeout(finish, ms);
            function finish() {
                signal?.removeEventListener('abort', cancel);
                resolve();
            }
            function cancel() {
                clearTimeout(timer);
                finish();
            }
            signal?.addEventListener('abort', cancel, { once: true });
        });
    }

    function getCookie(name) {
        const cookies = document.cookie
            .split(';')
            .map(part => part.trim())
            .filter(Boolean)
            .map(part => {
                const index = part.indexOf('=');
                return [part.slice(0, index), part.slice(index + 1)];
            });
        const map = Object.fromEntries(cookies);
        return name ? map[name] : map;
    }

    function gmFetch(url, options = {}) {
        return new Promise((resolve, reject) => {
            const { signal } = options;
            signal?.throwIfAborted();
            let request;
            let idleTimer;
            let loaded = 0;
            let finished = false;
            function finish(settle, value) {
                if (finished) return;
                finished = true;
                clearTimeout(idleTimer);
                signal?.removeEventListener('abort', abort);
                settle(value);
            }
            function abort() {
                finish(reject, signal.reason);
                request?.abort?.();
            }
            function fail(message, cause) {
                const error = new Error(message, { cause });
                if (options.idleTimeout && !loaded && cause?.status === 408) {
                    error.code = 'MEDIA_START_TIMEOUT';
                }
                finish(reject, error);
            }
            function resetIdleTimer() {
                clearTimeout(idleTimer);
                idleTimer = setTimeout(() => {
                    fail('Request timeout');
                    request?.abort?.();
                }, options.idleTimeout);
            }

            request = GM_xmlhttpRequest({
                url,
                method: options.method || 'GET',
                headers: options.headers || {},
                data: options.body,
                responseType: options.responseType,
                ...(options.idleTimeout ? {} : { timeout: options.timeout || 30000 }),
                onprogress: options.idleTimeout ? event => {
                    if (finished || !(event.loaded > loaded)) return;
                    loaded = event.loaded;
                    resetIdleTimer();
                    options.onProgress?.(loaded, event.total);
                } : undefined,
                onload: response => {
                    finish(resolve, {
                        ok: response.status >= 200 && response.status < 300,
                        status: response.status,
                        response,
                        responseHeaders: response.responseHeaders || '',
                        async json() {
                            return response.response;
                        },
                        async blob() {
                            const body = response.response;
                            return body instanceof Blob ? body : new Blob(body == null ? [] : [body], { type: body?.type || '' });
                        },
                        async text() {
                            if (typeof response.response === 'string') return response.response;
                            return response.responseText || '';
                        }
                    });
                },
                onerror: error => fail(error?.status === 408 ? 'Request timeout' : (error?.message || 'Network request failed'), error),
                ontimeout: error => fail('Request timeout', error),
                onabort: error => fail('Request aborted', error)
            });
            if (!finished) {
                signal?.addEventListener('abort', abort, { once: true });
                if (options.idleTimeout) resetIdleTimer();
            }
        });
    }

    function ensureStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            :root {
                --xedl-blue: #1d9bf0; --xedl-ink: #0f1419; --xedl-muted: #485b68; --xedl-border: rgb(83 100 113 / 22%);
                --xedl-error: #b42839; --xedl-track: #dde6ed; --xedl-notice: rgb(255 255 255 / 95%);
                --xedl-elevation: 0 2px 5px rgb(15 20 25 / 6%), 0 8px 26px var(--xedl-shadow);
                --xedl-pane: #fff; --xedl-pane-glass: rgb(252 253 254 / 94%);
                --xedl-control: rgb(241 241 241 / 78%); --xedl-rim: rgb(255 255 255 / 54%);
                --xedl-glint: rgb(255 255 255 / 20%); --xedl-focus: #0069a5;
                --xedl-view-color: #536471;
                --xedl-button-face: linear-gradient(150deg, #ffffffec, #f1f5f8cf);
                --xedl-button-border: #dfe6eb; --xedl-button-rim: #fff;
                --xedl-button-hover: linear-gradient(155deg, rgb(255 255 255 / 55%), transparent 62%), rgb(29 155 240 / 10%);
                --xedl-action: #0f1419; --xedl-on-action: #fff; --xedl-field: rgb(255 255 255 / 66%);
                --xedl-shadow: rgb(0 0 0 / 12%); --xedl-scheme: light;
                --xedl-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
            }
            :is(html[style*="color-scheme: dark"], html[style*="color-scheme:dark"], html[data-color-mode="dark"],
                [data-theme="dark"], body[style*="background-color: rgb(0, 0, 0)"], body[style*="background-color: rgb(21, 32, 43)"]) {
                --xedl-ink: #f2f5f7; --xedl-muted: #b1bec8; --xedl-border: rgb(209 220 229 / 19%);
                --xedl-error: #ff929b; --xedl-track: #343e46; --xedl-notice: rgb(23 28 32 / 96%);
                --xedl-pane: #191e23; --xedl-pane-glass: rgb(26 31 36 / 94%);
                --xedl-control: rgb(54 54 54 / 72%); --xedl-rim: rgb(255 255 255 / 18%);
                --xedl-glint: rgb(255 255 255 / 8%); --xedl-focus: #56b3f4;
                --xedl-view-color: #8b98a5;
                --xedl-button-face: linear-gradient(150deg, #2c3338bd, #191d21b0);
                --xedl-button-border: #333b41; --xedl-button-rim: #ffffff1c;
                --xedl-button-hover: linear-gradient(155deg, var(--xedl-glint), transparent 62%), rgb(29 155 240 / 16%);
                --xedl-action: #eff3f4; --xedl-on-action: #0f1419; --xedl-field: rgb(10 10 10 / 55%);
                --xedl-shadow: rgb(0 0 0 / 30%); --xedl-scheme: dark;
                --xedl-elevation: 0 2px 5px rgb(0 0 0 / 16%), 0 8px 26px var(--xedl-shadow);
            }
            /* Reserve only inline space. X measures virtualized cells before buttons mount. */
            .xedl-views { display: flex; align-self: center; align-items: center; flex: none; height: 0; margin-inline-start: 8px;
                color: var(--xedl-view-color); font: 400 max(12px, .86667rem)/1.25 TwitterChirp, -apple-system, system-ui, sans-serif;
                white-space: nowrap; overflow-anchor: none; }
            [role="group"] > .xedl-views { flex: 1 1 0%; min-width: 0; margin: 0; }
            .xedl-views > span { display: inline-flex; align-items: center; gap: 4px; }
            .xedl-views svg { width: 1.25rem; height: 1.25rem; }
            .xedl-action-item { position: relative; display: flex; align-self: stretch; align-items: center; justify-content: center;
                width: 32px; margin-inline-start: 4px; flex: none; overflow-anchor: none; }
            .xedl-action-item.xedl-in-gutter { position: absolute; inset-block: 0; inset-inline-start: -44px; margin: 0; }
            .xedl-button, .xedl-floating-button {
                box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
                font: inherit; cursor: pointer; color: var(--xedl-ink); border: 1px solid var(--xedl-border);
                background: linear-gradient(155deg, var(--xedl-glint), transparent 56%), var(--xedl-control);
                box-shadow: inset 0 1px 0 var(--xedl-rim);
                transition: transform 160ms var(--xedl-ease-out), color 180ms ease, border-color 180ms ease, background-color 180ms ease;
            }
            .xedl-button { position: absolute; width: 32px; height: 32px; border-radius: 50%; padding: 0;
                background: var(--xedl-button-face); border-color: var(--xedl-button-border);
                box-shadow: inset 0 1px 0 var(--xedl-button-rim), 0 1px 2px rgb(15 20 25 / 5%); }
            @media (hover: hover) and (pointer: fine) {
                .xedl-button:hover { color: var(--xedl-blue); background: var(--xedl-button-hover); border-color: rgb(29 155 240 / 28%); }
                .xedl-floating-button:hover { color: var(--xedl-blue); background-color: rgb(29 155 240 / 10%); border-color: transparent; }
                :is(.xedl-button, .xedl-floating-button).xedl-state-idle:hover .xedl-dl-arrow { transform: translateY(1.4px); }
            }
            .xedl-button:active, .xedl-floating-button:active, .xedl-btn:active { transform: scale(.95); }
            .xedl-button:focus-visible, .xedl-floating-button:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            :is(.xedl-button,.xedl-floating-button):is(.xedl-state-done,.xedl-state-partial) .xedl-icon { color: var(--xedl-blue); }
            .xedl-state-loading { cursor: default; }
            .xedl-state-loading .xedl-icon { color: var(--xedl-blue); }
            :is(.xedl-button,.xedl-floating-button).xedl-state-failed { color: var(--xedl-error); border-color: color-mix(in srgb, currentColor 55%, var(--xedl-border)); }
            .xedl-dl-arrow { transition: transform 180ms var(--xedl-ease-out); }
            .xedl-spin-arc { transform-origin: 12px 12px; animation: xedl-orbit 880ms linear infinite; }
            .xedl-loading-arrow { animation: xedl-arrow-flow 1.1s ease-in-out infinite; }
            [data-state-enter] .xedl-icon svg { animation: xedl-icon-in 190ms var(--xedl-ease-out) both; }
            [data-state-enter="done"], [data-state-enter="partial"] { animation: xedl-settle 260ms var(--xedl-ease-out); }
            :is([data-state-enter="done"], [data-state-enter="partial"]) .xedl-check-path {
                stroke-dasharray: 1; stroke-dashoffset: 1; animation: xedl-draw 260ms var(--xedl-ease-out) 40ms forwards;
            }
            [data-state-enter="failed"] { animation: xedl-shake 260ms var(--xedl-ease-out); }
            @keyframes xedl-orbit { to { transform: rotate(360deg); } }
            @keyframes xedl-arrow-flow { 0%, 100% { transform: translateY(-1px); } 50% { transform: translateY(1.4px); } }
            @keyframes xedl-icon-in { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
            @keyframes xedl-settle { 0% { transform: scale(0.92); } 55% { transform: scale(1.06); } 100% { transform: scale(1); } }
            @keyframes xedl-draw { to { stroke-dashoffset: 0; } }
            @keyframes xedl-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-2.5px); } 65% { transform: translateX(2.5px); } }
            @keyframes xedl-fade { from { opacity: 0; } to { opacity: 1; } }
            #${SCRIPT_ID}-menu { position: fixed; inset: auto; margin: 0; z-index: 2147483646; box-sizing: border-box; width: max-content;
                max-width: calc(100vw - 16px); min-width: 162px; padding: 5px; border: 1px solid var(--xedl-border); border-radius: 16px;
                color: var(--xedl-ink); background: linear-gradient(145deg, var(--xedl-glint), transparent 56%), var(--xedl-pane);
                box-shadow: inset 0 1px 0 var(--xedl-rim), inset 0 0 0 1px var(--xedl-glint), 0 2px 6px var(--xedl-shadow), 0 12px 32px var(--xedl-shadow);
                color-scheme: var(--xedl-scheme); animation: xedl-menu-in 160ms var(--xedl-ease-out) both; }
            @keyframes xedl-menu-in { from { opacity: 0; transform: scale(0.95) translateY(-2px); } to { opacity: 1; transform: scale(1) translateY(0); } }
            #${SCRIPT_ID}-menu button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 36px; padding: 0 10px;
                border: 1px solid transparent; border-radius: 10px; color: inherit; background: transparent; text-align: start; font: inherit; font-size: 14px; cursor: pointer;
                transition: background-color 140ms ease, color 140ms ease; }
            #${SCRIPT_ID}-menu button:hover, #${SCRIPT_ID}-menu button:focus-visible { background: var(--xedl-control); }
            #${SCRIPT_ID}-menu button:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            #${SCRIPT_ID}-menu svg { width: 16px; height: 16px; flex: none; }
            .xedl-button svg, .xedl-floating-button svg { width: 19px; height: 19px; display: block; overflow: visible; }
            .xedl-icon, .xedl-icon *, .xedl-label { pointer-events: none; user-select: none; }
            .xedl-icon { display: inline-flex; align-items: center; justify-content: center; }
            .xedl-floating-wrap { position: fixed; z-index: 2147483640; left: 16px; top: 50%; transform: translateY(-50%); overflow-anchor: none; }
            .xedl-batch-floating-wrap { position: fixed; z-index: 2147483640; left: 66.666vw; bottom: 24px; transform: translateX(-50%); overflow-anchor: none; }
            .xedl-floating-button { position: relative; min-width: 44px; height: 44px; padding: 0 15px; border-radius: 999px;
                background-color: var(--xedl-pane); box-shadow: inset 0 1px 0 var(--xedl-rim), 0 2px 6px var(--xedl-shadow); }
            .xedl-floating-button span { font-size: 14px; font-weight: 600; }
            #${TOAST_CONTAINER_ID} {
                --xedl-edge: 18px; --xedl-bottom: max(var(--xedl-edge), env(safe-area-inset-bottom));
                position: fixed; inset: auto var(--xedl-edge) var(--xedl-bottom) auto; margin: 0; padding: 0; border: 0;
                width: min(352px, 100vw - 2 * var(--xedl-edge)); max-width: none; max-height: none;
                background: transparent; overflow: visible; z-index: 2147483646; pointer-events: none;
                color-scheme: var(--xedl-scheme); font: 14px/1.45 system-ui, sans-serif; font-variant-numeric: tabular-nums;
            }
            #${TOAST_CONTAINER_ID}:is(:not([popover],[hidden]),:popover-open) { display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 10px; }
            #${TOAST_CONTAINER_ID}:empty { display: none; }
            #${TOAST_CONTAINER_ID}:has(> :nth-child(3)) { max-height: calc(100dvh - 110px); overflow-y: auto; overscroll-behavior: contain; }
            #${TOAST_CONTAINER_ID}:has(> :nth-child(3)) .xedl-toast { box-shadow: none; }
            @media (max-height: 400px) {
                #${TOAST_CONTAINER_ID} { max-height: calc(100vh - 108px); overflow-y: auto; overscroll-behavior: contain; }
            }
            .xedl-toast {
                box-sizing: border-box; position: relative; flex: none; width: 100%; min-width: 0; padding: 14px 16px;
                border: 1px solid var(--xedl-border); border-radius: 18px; background: var(--xedl-pane); color: var(--xedl-ink);
                box-shadow: var(--xedl-elevation); overflow-wrap: anywhere; pointer-events: auto;
                animation: xedl-notice-in 170ms var(--xedl-ease-out);
            }
            @keyframes xedl-notice-in { from { opacity: 0; transform: translateY(5px); } }
            .xedl-toast [hidden], .xedl-toast :empty:is(.xedl-toast-detail,.xedl-toast-actions,.xedl-toast-source) { display: none; }
            .xedl-toast-head, .xedl-toast-metrics, .xedl-toast-actions { display: flex; align-items: center; gap: 8px; }
            .xedl-toast-head { min-height: 28px; }
            .xedl-toast-icon, .xedl-toast-close { display: grid; place-items: center; flex: none; }
            .xedl-toast-icon { color: var(--xedl-blue); }
            .xedl-toast-icon svg { width: 20px; height: 20px; }
            .xedl-toast[data-state="failed"] .xedl-toast-icon { color: var(--xedl-error); }
            .xedl-toast[data-state="cancelled"] .xedl-toast-icon, .xedl-toast[data-state="info"] .xedl-toast-icon { color: var(--xedl-muted); }
            .xedl-toast-title { font-weight: 650; flex-shrink: 0; max-width: calc(100% - 84px); }
            .xedl-toast-source { min-width: 0; color: var(--xedl-muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .xedl-announcement { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
            .xedl-toast-detail, .xedl-toast-metrics { color: var(--xedl-muted); font-size: 13px; }
            .xedl-toast-detail { margin: 3px 0 0 28px; }
            .xedl-toast-actions { margin: 13px 0 0 28px; flex-wrap: wrap; }
            .xedl-toast-action, .xedl-toast-close {
                box-sizing: border-box; flex-shrink: 0; min-height: 32px; padding: 5px 12px; border-radius: 999px;
                border: 1px solid var(--xedl-border); color: inherit; background: transparent; font: inherit; font-size: 13px; font-weight: 600;
                cursor: pointer; transition: background-color 130ms ease, border-color 130ms ease;
            }
            .xedl-toast-close { padding: 0; color: var(--xedl-muted); width: 32px; border-color: transparent; margin: -2px 0 -2px auto; }
            .xedl-toast-action { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
            .xedl-toast-action svg { width: 17px; height: 17px; flex: none; }
            .xedl-toast-action.xedl-icon-only { width: 32px; height: 32px; padding: 0; border: 0; color: var(--xedl-muted); }
            .xedl-toast-action.xedl-cancel { background: var(--xedl-control); color: var(--xedl-ink); }
            .xedl-toast-action.xedl-cancel svg { width: 18px; height: 18px; }
            .xedl-toast-action.xedl-history { border: 1px solid var(--xedl-border); color: var(--xedl-ink); }
            .xedl-toast-action.xedl-history svg { width: 18px; height: 18px; }
            .xedl-toast-close svg { width: 16px; height: 16px; }
            .xedl-toast-head > .xedl-toast-action { margin: -2px 0 -2px auto; }
            .xedl-toast-action.xedl-primary { color: var(--xedl-on-action); background: var(--xedl-action); border-color: transparent; }
            .xedl-toast button:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-toast .xedl-primary:focus-visible { outline-color: var(--xedl-on-action); outline-offset: -4px; }
            .xedl-toast button:disabled { opacity: .6; cursor: default; }
            @media (hover: hover) and (pointer: fine) {
                .xedl-toast-close:hover, .xedl-toast-action:not(.xedl-primary):hover { background: var(--xedl-control); color: var(--xedl-focus); }
                .xedl-toast-action.xedl-cancel:hover { background: rgb(244 33 46 / 9%); color: var(--xedl-error); }
                .xedl-toast-action.xedl-primary:hover { background: color-mix(in srgb, var(--xedl-action) 86%, var(--xedl-on-action)); }
            }
            .xedl-toast-metrics { justify-content: space-between; margin-top: 7px; }
            .xedl-toast-percent { color: var(--xedl-ink); font-weight: 600; }
            .xedl-transfer progress { display: block; width: 100%; height: 5px; margin-top: 12px; border: 0; border-radius: 99px;
                appearance: none; -webkit-appearance: none; background: var(--xedl-track); overflow: clip; }
            .xedl-transfer progress::-webkit-progress-bar { background: transparent; }
            .xedl-transfer progress::-webkit-progress-value { border-radius: 99px; background: var(--xedl-blue); animation: var(--xedl-wait, none); }
            .xedl-transfer progress::-moz-progress-bar { border-radius: 99px; background: var(--xedl-blue); animation: var(--xedl-wait, none); }
            .xedl-transfer progress:indeterminate { --xedl-wait: xedl-wait 1.45s ease-in-out infinite; }
            @keyframes xedl-wait {
                from { inline-size: 30%; transform: translateX(-100%); }
                to { inline-size: 30%; transform: translateX(334%); }
            }
            @media (pointer: coarse) { .xedl-toast-action, .xedl-toast-close { min-height: 40px; } .xedl-toast-close, .xedl-toast-action.xedl-icon-only { width: 40px; } }
            @media (max-width: 600px) {
                #${TOAST_CONTAINER_ID} { --xedl-edge: 12px; width: calc(100vw - 24px); }
                .xedl-toast { padding: 12px 14px; }
            }
            @media (max-width: 1360px) {
                body:has(> .xedl-batch-floating-wrap) > #${TOAST_CONTAINER_ID} { bottom: calc(var(--xedl-bottom) + 64px); }
            }
            #${MODAL_ID} { position: fixed; inset: 0; z-index: 2147483645; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; box-sizing: border-box; background: transparent; padding: 20px; overflow-y: auto; }
            #${MODAL_ID}[open] { display: flex; align-items: flex-start; justify-content: center; }
            #${MODAL_ID}::backdrop { background: rgba(15, 20, 25, 0.48); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
            #${MODAL_ID}:has(.xedl-history-card) { overscroll-behavior: contain; }
            #${MODAL_ID}:has(.xedl-history-card)::backdrop { overflow: hidden; overscroll-behavior: contain; }
            .xedl-modal-card {
                box-sizing: border-box; color-scheme: var(--xedl-scheme); color: var(--xedl-ink); width: min(580px, 100%);
                max-height: calc(100% - 4px); overflow: auto; padding: 24px; margin: auto 0;
                border: 1px solid var(--xedl-border); border-radius: 24px; background: linear-gradient(145deg, var(--xedl-glint), transparent 52%), var(--xedl-pane);
                box-shadow: inset 0 1px 0 var(--xedl-rim), inset 0 0 0 1px var(--xedl-glint), 0 2px 4px var(--xedl-shadow), 0 14px 38px var(--xedl-shadow);
                animation: xedl-modal-in 210ms var(--xedl-ease-out) both;
            }
            @keyframes xedl-modal-in { from { opacity: 0; transform: scale(0.97) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
            .xedl-modal-card.xedl-modal-card-wide { width: min(1100px, 100%); display: flex; flex-direction: column; overflow: hidden; }
            .xedl-history-card { width: min(640px, 100%); display: flex; flex-flow: column; }
            .xedl-history-list { overflow-y: auto; overscroll-behavior: contain; }
            .xedl-history-search { box-sizing: border-box; min-width: 0; flex: 1; margin-inline-start: 8px; padding: 7px 10px; border: 1px solid var(--xedl-border); border-radius: 10px; color: inherit; background: var(--xedl-field); font: 14px/1.4 system-ui, sans-serif; }
            .xedl-history-search::placeholder { color: var(--xedl-muted); }
            .xedl-history-search:focus { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-history-more { margin: 8px auto 0; color: var(--xedl-focus); }
            .xedl-history-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
            .xedl-history-card .xedl-history-head h2 { margin: 0; }
            .xedl-history-filters { display: flex; align-items: center; justify-content: flex-start; gap: 5px; margin: 0 0 12px; }
            .xedl-history-control { min-height: 32px; border: 1px solid transparent; border-radius: 9px; padding: 4px 10px;
                background: transparent; color: var(--xedl-muted); font: inherit; font-size: 14px; line-height: 1.4; cursor: pointer;
                transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease; }
            .xedl-history-control:hover, .xedl-history-control[aria-pressed="true"] { background: linear-gradient(160deg, var(--xedl-glint), transparent 55%), var(--xedl-control); color: var(--xedl-ink); }
            .xedl-history-control[aria-pressed="true"] { font-weight: 600; border-color: var(--xedl-border); box-shadow: inset 0 1px 0 var(--xedl-rim); }
            .xedl-history-control:disabled { opacity: .6; cursor: default; }
            .xedl-history-card :is(button,a):focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-history-list { list-style: none; margin: 0; padding: 0; border-block-start: 1px solid var(--xedl-border); }
            .xedl-history-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 4px 12px;
                padding: 12px 0; border-bottom: 1px solid var(--xedl-border); font-size: 14px; }
            .xedl-history-subject { min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
            .xedl-history-meta, .xedl-history-note { margin: 0; color: var(--xedl-muted); font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
            .xedl-history-meta span { display: inline-block; }
            .xedl-history-note { margin-top: 12px; }
            .xedl-history-state { font-size: 12px; font-weight: 600; color: var(--xedl-muted); text-align: end; }
            .xedl-history-state[data-failed] { color: var(--xedl-error); }
            .xedl-history-link { display: inline-flex; align-items: center; gap: 3px; justify-self: end; min-height: 24px;
                color: var(--xedl-focus); font-size: 13px; text-decoration: none; border-radius: 5px; }
            .xedl-history-link svg { width: 14px; height: 14px; }
            .xedl-history-link:hover { text-decoration: underline; text-underline-offset: 3px; }
            .xedl-history-message { margin: 0; padding: 34px 0; border-block-start: 1px solid var(--xedl-border); color: var(--xedl-muted); font-size: 14px; }
            @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
                .xedl-modal-card, .xedl-floating-button, #${SCRIPT_ID}-menu { background-color: var(--xedl-pane-glass);
                    -webkit-backdrop-filter: blur(14px) saturate(1.12); backdrop-filter: blur(14px) saturate(1.12); }
                .xedl-toast { background: var(--xedl-notice); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }
            }
            .xedl-modal-card h2 { font-size: 20px; font-weight: 700; margin: 0 0 18px; }
            .xedl-field { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; margin-bottom: 16px; }
            .xedl-field label, .xedl-check { font-size: 14px; font-weight: 600; }
            .xedl-field textarea { box-sizing: border-box; width: 100%; min-height: 68px; resize: vertical; border-radius: 12px; border: 1px solid var(--xedl-border); padding: 12px 14px; font: 14px/1.5 ui-monospace, monospace; color: inherit; background: var(--xedl-field); }
            .xedl-hint, .xedl-preview { font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; color: var(--xedl-muted); }
            .xedl-tokens { display: flex; gap: 5px; flex-wrap: wrap; }
            .xedl-tokens button { color: var(--xedl-muted); background: var(--xedl-field); border: 1px solid var(--xedl-border);
                padding: 4px 7px; border-radius: 7px; font: 12px/1.4 ui-monospace, monospace; cursor: pointer; }
            .xedl-tokens button:hover { color: var(--xedl-focus); border-color: currentColor; }
            .xedl-preview { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; margin-block-start: 4px; }
            .xedl-preview strong { font-weight: 500; }
            .xedl-preview span { min-width: 0; color: var(--xedl-ink); font-family: ui-monospace, monospace; }
            .xedl-modal-card h2[tabindex="-1"]:focus { outline: none; }
            .xedl-field textarea:focus { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-field button:focus-visible, .xedl-check input:focus-visible, .xedl-btn:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-modal-card input[type="checkbox"] { accent-color: var(--xedl-blue); }
            .xedl-modal-card, #${SCRIPT_ID}-menu, .xedl-floating-button { font-family: system-ui, sans-serif; font-variant-numeric: tabular-nums; }
            .xedl-modal-card .xedl-btn-primary:focus-visible { outline-color: var(--xedl-on-action); outline-offset: -4px; }
            .xedl-title-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
            .xedl-modal-card .xedl-title-row h2 { margin: 0; }
            .xedl-dismiss { flex: none; display: grid; place-items: center; width: 34px; height: 34px; padding: 0; margin: -3px 0; background: transparent; border: 0; border-radius: 50%; color: var(--xedl-ink); cursor: pointer; }
            .xedl-dismiss svg { width: 19px; height: 19px; }
            .xedl-dismiss:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-dismiss:hover { background: var(--xedl-control); }
            .xedl-picker .xedl-btn-primary { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 40px; }
            .xedl-picker .xedl-btn-primary svg { width: 18px; height: 18px; }
            .xedl-check:has(:disabled) { opacity: .58; cursor: default; }
            .xedl-check input:disabled { cursor: default; }
            .xedl-check-row { display: grid; border-block: 1px solid var(--xedl-border); padding-block: 5px; }
            .xedl-check { display: flex; flex-direction: row-reverse; justify-content: space-between; align-items: center; gap: 10px; padding: 7px 1px; cursor: pointer; }
            .xedl-check input { appearance: none; box-sizing: border-box; flex: none; width: 36px; height: 22px; padding: 2px; margin: 0;
                background: var(--xedl-border); border-radius: 999px; border: 1px solid transparent; cursor: pointer; }
            .xedl-check input::before { content: ""; display: block; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / 22%); }
            .xedl-check input:checked { background: var(--xedl-blue); }
            .xedl-check input:checked::before { transform: translateX(14px); }
            @media (forced-colors: active) {
               .xedl-check input { appearance: auto; width: 18px; height: 18px; }
                .xedl-check input::before { display: none; }
            }
            .xedl-picker { display: flex; flex-direction: column; }
            .xedl-picker h2 { margin-bottom: 6px; }
            .xedl-picker .xedl-hint { font-size: 14px; }
            .xedl-picker .xedl-actions { margin-top: 16px; justify-content: flex-end; }
            .xedl-picker .xedl-check { margin-inline-end: auto; flex-direction: row; }
            .xedl-picker .xedl-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 8px; }
            .xedl-tools .xedl-select-all { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 4px 0 0; font-size: 14px; cursor: pointer; }
            .xedl-tools .xedl-select-all input { width: 18px; height: 18px; margin: 0; cursor: pointer; }
            .xedl-tools .xedl-select-all input:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -2px; }
            .xedl-tools .xedl-hint { margin-inline-start: auto; font-size: 13px; }
            .xedl-picker .xedl-media-more { grid-column: 1 / -1; margin: 0 auto; }
            .xedl-picker .xedl-media-more[hidden] { display: none; }
            .xedl-tools .xedl-btn { padding: 7px 8px; border-radius: 9px; color: var(--xedl-focus); }
            .xedl-media-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; overflow-y: auto; overscroll-behavior: contain; min-height: 0; }
            .xedl-modal-card-wide .xedl-media-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr)); }
            .xedl-media-card { position: relative; border-radius: 16px; overflow: hidden; background: var(--xedl-control); min-height: 160px; }
            .xedl-modal-card-wide .xedl-media-card { content-visibility: auto; contain-intrinsic-block-size: auto 160px; }
            .xedl-media-card label { display: block; cursor: pointer; height: 100%; user-select: none; -webkit-user-select: none; }
            .xedl-media-card input { appearance: none; box-sizing: border-box; position: absolute; top: 10px; left: 10px; width: 22px; height: 22px;
                margin: 0; z-index: 2; background: rgb(15 20 25 / 36%); border: 2px solid #fff; border-radius: 50%; cursor: pointer; }
            .xedl-media-card input:checked { background: var(--xedl-blue); border-color: var(--xedl-blue); }
            .xedl-media-card input:checked::after { content: ""; position: absolute; width: 9px; height: 5px; left: 4px; top: 4px;
                transform: rotate(-45deg); border: solid #fff; border-width: 0 0 2px 2px; }
            .xedl-media-card input:focus-visible { outline: 2px solid white; outline-offset: -2px; }
            @media (forced-colors: active) {
                .xedl-media-card input { appearance: auto; }
                .xedl-media-card input:checked::after { display: none; }
                .xedl-transfer progress { appearance: auto; -webkit-appearance: auto; }
            }
            .xedl-media-thumb { position: absolute; inset: 0; }
            .xedl-media-thumb img { width: 100%; height: 100%; object-fit: cover; }
            .xedl-media-thumb::after { content: ""; position: absolute; inset: 0; background: linear-gradient(rgb(0 0 0 / 12%), transparent 30%); }
            .xedl-media-meta { position: absolute; inset: auto 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px;
                padding: 26px 12px 10px; color: #fff; background: linear-gradient(transparent, rgb(0 0 0 / 72%)); z-index: 1; }
            .xedl-media-title { display: inline-flex; gap: 6px; align-items: center; font-size: 13px; font-weight: 600; }
            .xedl-media-title svg { width: 16px; height: 16px; }
            .xedl-media-desc { margin-inline-start: auto; font-size: 12px; line-height: 1.4; opacity: 0.92; }
            .xedl-media-chip { position: absolute; top: 10px; right: 10px; z-index: 2; font-size: 12px; font-weight: 700; border-radius: 999px; padding: 5px 8px; background: rgba(15, 20, 25, 0.75); color: #fff; }
            .xedl-media-card.xedl-no-preview { min-height: 120px; }
            .xedl-media-card.xedl-no-preview .xedl-media-thumb { background: #354552; }
            .xedl-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 20px; }
            .xedl-modal-card.xedl-modal-card-wide .xedl-actions { margin-top: 16px; flex: 0 0 auto; }
            .xedl-actions-group { display: flex; gap: 10px; flex-wrap: wrap; }
            .xedl-btn { border: 1px solid transparent; border-radius: 999px; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; padding: 9px 16px; transition: transform 0.18s ease, opacity 0.18s ease; }
            .xedl-btn:hover:not(:disabled) { border-color: var(--xedl-focus); }
            .xedl-btn:disabled { opacity: .5; cursor: default; }
            .xedl-btn-primary { background: linear-gradient(165deg, var(--xedl-glint), transparent 36%), var(--xedl-action); color: var(--xedl-on-action); box-shadow: 0 1px 2px var(--xedl-shadow); }
            .xedl-btn-secondary { background: transparent; border-color: var(--xedl-border); color: inherit; }
            .xedl-btn-ghost { background: transparent; color: var(--xedl-muted); }
            .xedl-media-card:has(:focus-visible) { outline: 3px solid var(--xedl-blue); outline-offset: -3px; }
            .xedl-media-card:has(input:not(:checked)) .xedl-media-thumb img { opacity: .52; }
            @media (max-height: 500px) { .xedl-modal-card.xedl-picker { display: block; overflow-y: auto; } }
            @media (max-width: 600px) {
                .xedl-modal-card { padding: 18px; border-radius: 20px; }
                .xedl-history-filters { flex-wrap: wrap; }
                .xedl-history-search { order: 1; flex-basis: 100%; margin: 4px 0 0; font-size: 16px; }
                .xedl-field textarea { font-size: 16px; }
                .xedl-modal-card .xedl-field .xedl-preview { font-size: 13px; }
                .xedl-media-desc, .xedl-history-meta, .xedl-history-note, .xedl-history-state,
                .xedl-tokens button, .xedl-media-chip { font-size: 13px; }
                .xedl-picker .xedl-media-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
                .xedl-picker .xedl-media-card { min-height: 134px; border-radius: 14px; }
                .xedl-media-meta { padding: 22px 9px 8px; }
                .xedl-media-chip { top: 10px; right: 8px; padding: 3px 6px; }
                .xedl-modal-card-wide .xedl-media-card { contain-intrinsic-block-size: auto 134px; }
                .xedl-picker .xedl-actions { gap: 8px; }
                .xedl-picker .xedl-check { font-size: 13px; gap: 7px; }
                .xedl-picker .xedl-tools { gap: 4px 8px; }
                .xedl-modal-card h2 { font-size: 18px; }
                .xedl-picker .xedl-actions-group { justify-content: flex-end; }
                .xedl-picker .xedl-btn { padding-inline: 10px; }
                .xedl-picker .xedl-tools .xedl-btn { padding-inline: 7px; }
                .xedl-batch-floating-wrap { left: 50%; bottom: max(18px, env(safe-area-inset-bottom)); }
            }
            @media (max-width: 370px) {
                #${MODAL_ID} { padding: 12px; }
                .xedl-picker .xedl-btn-primary { font-size: 13px; gap: 5px; }
                .xedl-picker .xedl-check { gap: 5px; }
                .xedl-picker .xedl-media-card { min-height: 116px; }
                .xedl-modal-card-wide .xedl-media-card { contain-intrinsic-block-size: auto 116px; }
                .xedl-picker:lang(en) .xedl-media-chip { top: 38px; left: 9px; right: auto; }
            }
            @media (prefers-reduced-motion: reduce) {
                .xedl-button, .xedl-floating-button, .xedl-btn, .xedl-toast, .xedl-dl-arrow { transition: none; }
                .xedl-transfer progress:indeterminate { --xedl-wait: none; }
                .xedl-toast, .xedl-toast button, .xedl-spin-arc, .xedl-loading-arrow,
                [data-state-enter="done"], [data-state-enter="partial"], [data-state-enter="failed"] { animation: none; transition: none; }
                .xedl-modal-card, #${SCRIPT_ID}-menu, [data-state-enter] .xedl-icon svg { animation-name: xedl-fade; }
                :is([data-state-enter="done"], [data-state-enter="partial"]) .xedl-check-path { stroke-dasharray: none; stroke-dashoffset: 0; animation: none; }
            }
            @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
                .xedl-modal-card, .xedl-floating-button, #${SCRIPT_ID}-menu { background: var(--xedl-pane); -webkit-backdrop-filter: none; backdrop-filter: none; }
                .xedl-toast { background: var(--xedl-pane); }
                .xedl-toast, #${MODAL_ID}::backdrop { -webkit-backdrop-filter: none; backdrop-filter: none; }
            }
        `;
        document.documentElement.appendChild(style);
    }

    function ensureToastContainer() {
        let container = document.getElementById(TOAST_CONTAINER_ID);
        if (container) return container;
        container = document.createElement('div');
        container.id = TOAST_CONTAINER_ID;
        container.lang = getLangCode();
        container.setAttribute('role', 'region');
        container.setAttribute('aria-label', t('toast.region'));
        if (typeof container.showPopover === 'function') container.setAttribute('popover', 'manual');
        document.body.appendChild(container);
        return container;
    }

    function syncNotices() {
        const container = document.getElementById(TOAST_CONTAINER_ID);
        if (!container) return;
        const visible = !document.getElementById(MODAL_ID)?.open && !!container.childElementCount;
        if (container.hasAttribute('popover')) {
            if (visible && !container.matches(':popover-open')) container.showPopover();
            else if (!visible) container.hidePopover();
        } else {
            container.hidden = !visible;
        }
        for (const notice of container.children) notice.dispatchEvent(new Event('xedl-visibility'));
    }

    function iconSvg(name) {
        return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${BUTTON_ICONS[name]}</svg>`;
    }

    function showToast(message, duration = 2400, kind = 'info', { trigger, description, handle } = {}) {
        ensureStyles();
        const container = ensureToastContainer();
        const toast = document.createElement('div');
        toast.className = 'xedl-toast';
        toast.innerHTML = `
            <div class="xedl-toast-head">
                <span class="xedl-toast-icon" aria-hidden="true"></span>
                <span class="xedl-toast-title"></span>
                <span class="xedl-toast-source"></span>
                <button type="button" class="xedl-toast-close" aria-label="${t('activity.close')}" hidden>
                    ${iconSvg('close')}
                </button>
            </div>
            <span class="xedl-announcement" role="status"></span>
            <div class="xedl-toast-detail"></div>
            <div class="xedl-toast-actions"></div>`;
        const head = toast.querySelector('.xedl-toast-head');
        const title = head.querySelector('.xedl-toast-title');
        const source = head.querySelector('.xedl-toast-source');
        const icon = head.querySelector('.xedl-toast-icon');
        const close = head.querySelector('button');
        const detail = toast.querySelector('.xedl-toast-detail');
        const actions = toast.querySelector('.xedl-toast-actions');
        const returnTo = trigger || document.activeElement;
        let timer, deadline, remaining = 0;
        let frame, meter, metrics, amount, percent, latest;
        let hovering = false;
        let announced = false;
        function schedule() {
            if (timer) {
                clearTimeout(timer);
                timer = null;
                remaining = Math.max(1, deadline - performance.now());
            }
            if (document.getElementById(MODAL_ID)?.open || document.hidden) return;
            if (!announced && remaining) {
                announced = true;
                const text = [title.textContent, detail.textContent].filter(Boolean).join(' ');
                if (typeof toast.ariaNotify === 'function') toast.ariaNotify(text);
                else {
                    const live = toast.querySelector('[role="status"]');
                    live.textContent = text;
                }
            }
            if (!remaining || hovering || toast.matches(':focus-within')) return;
            deadline = performance.now() + remaining;
            timer = setTimeout(api.close, remaining);
        }
        function paint() {
            frame = null;
            const { index, total, loaded, bytes } = latest;
            const message = getProgressMessage(index + 1, total);
            if (title.textContent !== message) {
                title.textContent = message;
                meter.setAttribute('aria-label', message);
            }
            const known = bytes > 0 && bytes >= loaded;
            if (known) {
                if (meter.max !== bytes) meter.max = bytes;
                if (!meter.hasAttribute('value') || meter.value !== loaded) meter.value = loaded;
            } else {
                meter.removeAttribute('value');
            }
            const text = known ? `${formatBytes(loaded)} / ${formatBytes(bytes)}`
                : loaded ? formatBytes(loaded) : t('toast.waiting');
            const ratio = known ? Math.floor(loaded / bytes * 100) + '%' : '';
            if (amount.textContent !== text) amount.textContent = text;
            if (percent.textContent !== ratio) percent.textContent = ratio;
        }
        function stopProgress() {
            if (frame != null) cancelAnimationFrame(frame);
            frame = null;
            if (!meter) return;
            toast.classList.remove('xedl-transfer');
            meter.remove();
            metrics.remove();
            meter = null;
        }
        const api = {
            action(label, handler, iconName, primary = false) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'xedl-toast-action';
                if (primary) button.classList.add('xedl-primary');
                if (iconName) button.innerHTML = iconSvg(iconName);
                if (iconName === 'stop' || iconName === 'history') {
                    button.classList.add('xedl-icon-only');
                    button.setAttribute('aria-label', label);
                    button.title = label;
                } else {
                    button.append(label);
                }
                if (iconName === 'stop') button.classList.add('xedl-cancel');
                if (iconName === 'history') button.classList.add('xedl-history');
                button.onclick = handler;
                (iconName === 'stop' ? head : actions).appendChild(button);
            },
            transfer(index, total, loaded = 0, bytes = 0) {
                if (!meter) {
                    toast.classList.add('xedl-transfer');
                    meter = document.createElement('progress');
                    metrics = document.createElement('div');
                    metrics.className = 'xedl-toast-metrics';
                    amount = document.createElement('span');
                    percent = document.createElement('span');
                    percent.className = 'xedl-toast-percent';
                    metrics.append(amount, percent);
                    toast.append(meter, metrics);
                }
                latest = { index, total, loaded, bytes };
                if (frame == null) frame = requestAnimationFrame(paint);
            },
            update(nextMessage) {
                stopProgress();
                if (title.textContent !== nextMessage) title.textContent = nextMessage;
            },
            show(text, stateName, timeout, description = '', handle = '') {
                if (timer) clearTimeout(timer);
                timer = null;
                remaining = timeout;
                announced = false;
                api.update(text);
                toast.dataset.state = stateName;
                icon.innerHTML = iconSvg(stateName === 'loading' ? 'idle' : stateName);
                source.textContent = handle ? '@' + handle : '';
                source.title = source.textContent;
                detail.textContent = description;
                close.hidden = !timeout;
                const cancel = head.querySelector('.xedl-cancel');
                if (cancel?.matches(':focus-visible') && !close.hidden) close.focus({ preventScroll: true });
                cancel?.remove();
                actions.replaceChildren();
                schedule();
            },
            close() {
                clearTimeout(timer);
                stopProgress();
                document.removeEventListener('visibilitychange', schedule);
                const focused = toast.contains(document.activeElement);
                toast.remove();
                if (!container.childElementCount) container.remove();
                if (focused && returnTo?.isConnected) returnTo.focus({ preventScroll: true });
            }
        };
        close.onclick = api.close;
        toast.addEventListener('pointerenter', event => {
            if (event.pointerType === 'mouse') { hovering = true; schedule(); }
        });
        toast.addEventListener('pointerleave', () => { hovering = false; schedule(); });
        toast.addEventListener('focusin', schedule);
        toast.addEventListener('focusout', () => queueMicrotask(() => { if (toast.isConnected) schedule(); }));
        toast.addEventListener('xedl-visibility', schedule);
        document.addEventListener('visibilitychange', schedule);
        container.prepend(toast);
        syncNotices();
        api.show(message, kind, duration, description, handle);
        return api;
    }

    function formatBytes(bytes) {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
        return `${(bytes / 1048576).toFixed(1)} MiB`;
    }

    function openDB() {
        if (state.dbPromise) return state.dbPromise;
        state.dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'postId' });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
            request.onblocked = () => reject(new Error('History database is busy'));
        });
        return state.dbPromise.catch(error => { state.dbPromise = null; throw error; });
    }

    async function loadHistoryCache() {
        if (!state.config.rememberHistory) {
            state.historyCache.clear();
            return;
        }
        const entries = await readHistory();
        if (!state.config.rememberHistory) return;
        for (const entry of entries) {
            if (entry.kind !== 'failure' && !state.historyCache.has(entry.postId)) state.historyCache.set(entry.postId, entry);
        }
    }

    async function readHistory() {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    function buildFailureRecord(context, stage, error, failedCount) {
        const message = typeof error?.message === 'string' ? error.message : '';
        const status = Number(error?.cause?.status || message.match(/failed with status (\d{3})/i)?.[1]);
        const reason = !error ? 'missing' : /timeout/i.test(message) || status === 408 ? 'timeout'
            : error.code === 'INVALID_MEDIA' ? 'invalid'
            : message === 'Network request failed' ? 'network' : message === 'Request aborted' ? 'aborted' : 'other';
        return {
            kind: 'failure', postId: `failure:${crypto.randomUUID()}`, sourcePostId: context.postId || '',
            userId: context.userId || '', userName: context.userName || '', batch: !!context.batch,
            downloadedAt: new Date().toISOString(), stage, reason,
            status: status >= 400 && status <= 599 ? status : null, failedCount
        };
    }

    async function markFailure(context, stage, error, failedCount) {
        if (!state.config.rememberHistory) return;
        try {
            const db = await openDB();
            if (!state.config.rememberHistory) return;
            const entry = buildFailureRecord(context, stage, error, failedCount);
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).put(entry);
                tx.oncomplete = resolve;
                tx.onabort = () => reject(tx.error);
            });
        } catch (error) {
            console.warn(SCRIPT_ID, error);
        }
    }

    function isMediaSaved(postId, item) {
        return state.config.rememberHistory && !!state.historyCache.get(postId)?.mediaKeys?.includes(mediaKey(item));
    }

    function historyState(postId) {
        const entry = state.config.rememberHistory && state.historyCache.get(postId);
        if (!entry) return 'idle';
        if (!entry.mediaKeys) return 'done'; // Older records only identify the post.
        return entry.complete ? 'done' : 'partial';
    }

    async function markHistory(context, items, knownMedia) {
        if (!state.config.rememberHistory || !items.length) return;
        const entries = new Map();
        const downloadedAt = new Date().toISOString();
        for (const item of items) {
            const post = context || profileItemContext(item);
            if (!post.postId) continue;
            if (!entries.has(post.postId)) {
                const cached = state.historyCache.get(post.postId);
                entries.set(post.postId, { ...cached, ...post, downloadedAt, mediaKeys: [...(cached?.mediaKeys || [])] });
            }
            const entry = entries.get(post.postId);
            const key = mediaKey(item);
            if (!entry.mediaKeys.includes(key)) entry.mediaKeys.push(key);
        }
        function merge(entry, stored) {
            const keys = new Set([...entry.mediaKeys, ...(stored?.mediaKeys || [])]);
            const complete = knownMedia ? knownMedia.every(item => keys.has(mediaKey(item))) : !!(stored?.complete || entry.complete);
            return { ...entry, mediaCount: keys.size, mediaKeys: [...keys], complete };
        }
        for (const [id, entry] of entries) {
            const updated = merge(entry);
            entries.set(id, updated);
            state.historyCache.set(id, updated);
        }
        try {
            const db = await openDB();
            if (!state.config.rememberHistory) return;
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                const store = tx.objectStore(STORE_NAME);
                const updates = [];
                for (const [id, entry] of entries) {
                    const read = store.get(id);
                    read.onsuccess = () => {
                        const updated = merge(entry, read.result);
                        store.put(updated);
                        updates.push(updated);
                    };
                }
                tx.oncomplete = () => {
                    for (const updated of updates) {
                        const id = updated.postId;
                        if (state.historyCache.get(id) === entries.get(id)) state.historyCache.set(id, updated);
                    }
                    resolve();
                };
                tx.onabort = () => reject(tx.error);
            });
        } catch (error) {
            if (!state.historyWarningShown) showToast(t('toast.historyFailed'), 6500, 'failed');
            state.historyWarningShown = true;
            console.warn(SCRIPT_ID, error);
        }
    }

    async function clearHistory() {
        try {
            const db = await openDB();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).clear();
                tx.oncomplete = resolve;
                tx.onabort = () => reject(tx.error);
            });
            state.historyCache.clear();
            processAll();
            showToast(t('toast.historyCleared'), 2400, 'done');
        } catch (error) {
            console.warn(SCRIPT_ID, error);
            showToast(t('toast.historyFailed'), 6500, 'failed');
        }
    }

    function createApiHeaders() {
        const headers = {
            authorization: GRAPHQL.authorization,
            'x-csrf-token': getCookie('ct0') || '',
            'x-twitter-client-language': 'en',
            'x-twitter-active-user': 'yes',
            'content-type': 'application/json'
        };
        const guestToken = getCookie('gt');
        if (guestToken) {
            headers['x-guest-token'] = guestToken;
        } else {
            headers['x-twitter-auth-type'] = 'OAuth2Session';
        }
        return headers;
    }

    function parseTweetIdentifiers(url) {
        if (!url) return null;
        const webMatch = url.match(/^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/i\/web\/status\/(\d+)/i);
        if (webMatch) return { userId: '', postId: webMatch[1] };
        const match = url.match(/^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/([^/?#]+)\/status\/(\d+)/i);
        if (!match) return null;
        return { userId: match[1] === 'i' ? '' : match[1], postId: match[2] };
    }

    function isMediaViewRoute() {
        return /\/status\/\d+\/(photo|video)\//.test(location.pathname);
    }

    function isProfileMediaRoute() {
        return /^\/[^/]+\/media\/?$/.test(location.pathname) && !/^\/i\//.test(location.pathname);
    }

    function getProfileMediaRouteUserId() {
        const match = location.pathname.match(/^\/([^/]+)\/media\/?$/);
        return match?.[1] || '';
    }

    function resolveBestStatusFromArticle(article) {
        const weighted = new Map();
        const anchors = Array.from(article.querySelectorAll('a[href*="/status/"]'));

        anchors.forEach(anchor => {
            const parsed = parseTweetIdentifiers(anchor.href);
            if (!parsed) return;

            let score = 1;
            if (anchor.querySelector('time')) score += 6;
            if (anchor.href.includes('/analytics')) score += 4;
            if (anchor.href.includes('/photo/') || anchor.href.includes('/video/')) score += 2;
            if (anchor.closest('[data-testid="User-Name"]')) score += 3;
            if (location.pathname.includes(`/status/${parsed.postId}`)) score += 5;

            const key = `${parsed.userId}:${parsed.postId}`;
            weighted.set(key, (weighted.get(key) || 0) + score);
        });

        const best = Array.from(weighted.entries())
            .sort((a, b) => b[1] - a[1])[0]?.[0];

        if (!best) return null;
        const [userId, postId] = best.split(':');
        return { userId, postId };
    }

    function getMainTweetUrl(article) {
        const timeLink = article.querySelector('a[href*="/status/"] time')?.parentElement;
        if (timeLink?.href) return timeLink.href;
        const weighted = resolveBestStatusFromArticle(article);
        if (weighted) return `https://${host}/${weighted.userId}/status/${weighted.postId}`;
        const directLink = article.querySelector('a[href*="/status/"]');
        return directLink?.href || '';
    }

    function extractDisplayName(userNameRoot, fallbackUserId) {
        if (!userNameRoot) return fallbackUserId;

        const primaryRow = userNameRoot.querySelector(':scope > div:first-child');
        const primaryText = primaryRow?.textContent?.replace(/\s+/g, ' ').trim();
        if (primaryText) {
            return primaryText;
        }

        const fallbackText = Array.from(userNameRoot.querySelectorAll('span'))
            .map(node => node.textContent?.replace(/\s+/g, ' ').trim() || '')
            .filter(Boolean)
            .filter(text => !text.startsWith('@'))
            .filter(text => text !== '·' && text !== '•')
            .find(Boolean);

        return fallbackText || fallbackUserId;
    }

    function getTweetContext(article) {
        const mainTweetUrl = getMainTweetUrl(article) || (article.matches('article[data-testid="tweet"]') ? location.href : '');
        const parsed = parseTweetIdentifiers(mainTweetUrl) || resolveBestStatusFromArticle(article);
        if (!parsed) return null;

        const userNameRoot = article.querySelector('[data-testid="User-Name"]');
        const timeElement = article.querySelector('a[href*="/status/"] time');
        return {
            ...parsed,
            userName: extractDisplayName(userNameRoot, parsed.userId),
            postTime: timeElement?.getAttribute('datetime') || ''
        };
    }

    function normalizeImageUrl(url) {
        try {
            const target = new URL(url);
            if (target.hostname !== 'pbs.twimg.com') return url;
            if (target.pathname.startsWith('/media/')) target.searchParams.set('name', 'orig');
            return target.toString();
        } catch (error) {
            return url;
        }
    }

    function getUrlExt(url) {
        try {
            const target = new URL(url);
            if (target.searchParams.has('format')) return target.searchParams.get('format') || 'jpg';
            const pathname = target.pathname.toLowerCase();
            const match = pathname.match(/\.([a-z0-9]{2,5})$/i);
            return match?.[1] || 'jpg';
        } catch (error) {
            return 'jpg';
        }
    }

    function mediaKey(item) {
        if (item.typeLabel === 'photo') {
            const match = item.url.match(/^https:\/\/pbs\.twimg\.com\/media\/([\w-]+)(?:\.[a-z0-9]+)?(?:[?#]|$)/i);
            if (match) return 'photo:' + match[1];
        }
        if (item.typeLabel === 'gif' || item.typeLabel === 'video') {
            const match = item.url.match(/^https:\/\/video\.twimg\.com\/(ext_tw_video|amplify_video|tweet_video)\/([\w-]+)(?:[./?#]|$)/i);
            if (match) return match[1] + ':' + match[2];
        }
        return item.url;
    }

    function dedupeMedia(items) {
        const unique = new Map();
        for (const item of items) {
            if (!item?.url) continue;
            const key = mediaKey(item);
            const previous = unique.get(key);
            // The first source supplies the download rendition and original order.
            unique.set(key, previous ? { ...item, ...previous, previewUrl: previous.previewUrl || item.previewUrl } : item);
        }
        return Array.from(unique.values());
    }

    function collectQuotePostIds(article, mainPostId) {
        if (!article?.querySelectorAll) return [];
        const ids = [];
        const seen = new Set(mainPostId ? [String(mainPostId)] : []);
        for (const anchor of article.querySelectorAll('a[href*="/status/"]')) {
            const parsed = parseTweetIdentifiers(anchor.href);
            if (parsed?.postId && !seen.has(parsed.postId)) {
                seen.add(parsed.postId);
                ids.push(parsed.postId);
            }
        }
        return ids;
    }

    function quickHasMedia(article) {
        return Boolean(
            article.querySelector('img[src*="pbs.twimg.com/media/"]') ||
            article.querySelector('div[data-testid="videoPlayer"]') ||
            article.querySelector('img[src*="tweet_video_thumb"]') ||
            article.querySelector('img[src*="ext_tw_video_thumb"]') ||
            article.querySelector('img[src*="amplify_video_thumb"], img[src*="amplify_tw_video_thumb"]')
        );
    }

    function collectDomMedia(article) {
        const images = Array.from(article.querySelectorAll('img[src*="pbs.twimg.com/media/"]'))
            .filter(img => {
                if (!img.src) return false;
                if (img.closest('a[href*="/photo/"]')) return true;
                if (img.closest('div[data-testid="videoPlayer"]')) return false;
                if (img.closest('[data-testid="tweetPhoto"]')) return true;
                if (img.closest('[data-testid="card.wrapper"]')) return false;
                if (img.closest('aside')) return false;
                if (img.closest('[aria-label*="Avatar"]')) return false;
                return !img.closest('a[href*="/status/"][role="link"]');
            })
            .map(img => ({
                url: normalizeImageUrl(img.src),
                typeLabel: 'photo',
                ext: getUrlExt(img.src),
                previewUrl: img.src
            }));

        const videos = [];
        const gifs = [];

        const videoPlayers = Array.from(article.querySelectorAll('div[data-testid="videoPlayer"]'));
        const videoElements = videoPlayers.flatMap(player => Array.from(player.querySelectorAll('video')));
        videoElements.forEach(video => {
            if (video.src?.includes('tweet_video')) {
                gifs.push({
                    url: video.src,
                    typeLabel: 'gif',
                    ext: getUrlExt(video.src) || 'mp4',
                    previewUrl: video.poster || ''
                });
            }
        });

        const thumbImages = Array.from(article.querySelectorAll('img[src]'));
        thumbImages.forEach(img => {
            const src = img.src;
            if (!src) return;
            if (src.includes('tweet_video_thumb')) {
                const gifId = src.split('?')[0].split('/').pop().replace(/\.[a-z0-9]+$/i, '');
                gifs.push({
                    url: `https://video.twimg.com/tweet_video/${gifId}.mp4`,
                    typeLabel: 'gif',
                    ext: 'mp4',
                    previewUrl: src
                });
            } else if (
                src.includes('ext_tw_video_thumb') ||
                src.includes('amplify_video_thumb') ||
                src.includes('amplify_tw_video_thumb')
            ) {
                videos.push({
                    url: src,
                    typeLabel: 'video-placeholder',
                    ext: 'jpg',
                    previewUrl: src
                });
            }
        });

        return {
            images: dedupeMedia(images),
            gifs: dedupeMedia(gifs),
            videoPlaceholders: dedupeMedia(videos),
            hasVideoPlayer: videoPlayers.length > 0
        };
    }

    function getRelatedTweetIds(tweet) {
        const ids = [];
        const seen = new Set();
        const visited = new Set();
        function push(id) {
            const value = id ? String(id) : '';
            if (/^\d+$/.test(value) && !seen.has(value)) {
                seen.add(value);
                ids.push(value);
            }
        }
        function inspect(raw) {
            const target = extractTweetResult(raw);
            if (!target || visited.has(target)) return;
            visited.add(target);
            push(target.legacy?.quoted_status_id_str);
            push(parseTweetIdentifiers(target.quoted_status_permalink?.expanded)?.postId);
            for (const entry of target.legacy?.entities?.urls || []) {
                const expanded = entry?.expanded_url || '';
                if (!/\/(video|photo)\//i.test(expanded)) continue;
                push(parseTweetIdentifiers(expanded)?.postId);
            }
            const retweeted = target.legacy?.retweeted_status_result?.result || target.retweeted_status_result?.result;
            if (retweeted) inspect(retweeted);
        }
        inspect(tweet);
        return ids;
    }

    async function fetchTweetMedia(postId, options = {}) {
        const { depth = 0, expectsVideo = false, visited = new Set() } = options;
        const cached = state.graphCache.get(postId);
        if (cached && (!expectsVideo || cached.some(item => item.typeLabel !== 'photo'))) return cached;
        if (state.graphRequests.has(postId)) return state.graphRequests.get(postId);

        const request = (async () => {
            visited.add(String(postId));
            const variables = {
                tweetId: postId,
                withCommunity: false,
                includePromotedContent: false,
                withVoice: false
            };

            const url = encodeURI(
                `https://${host}/i/api/graphql/${GRAPHQL.queryId}/${GRAPHQL.operationName}?variables=${JSON.stringify(variables)}&features=${JSON.stringify(GRAPHQL.features)}&fieldToggles=${JSON.stringify(GRAPHQL.fieldToggles)}`
            );

            const res = await gmFetch(url, {
                method: 'GET',
                headers: createApiHeaders(),
                responseType: 'json'
            });
            if (!res.ok) throw new Error(`GraphQL request failed with status ${res.status}`);
            const payload = await res.json();
            const tweet = getTweetResultObject(payload);
            const hasTweetData = Boolean(tweet?.legacy || tweet?.extended_entities || tweet?.card || tweet?.quoted_status_result);
            let media = hasTweetData ? collectGraphMediaFromTweet(tweet) : [];
            if (!hasTweetData || (payload?.errors?.length && !media.length)) {
                throw new Error('GraphQL request failed: missing tweet data');
            }

            const needsRelatedLookup = depth < 1 && (!media.length || (expectsVideo && !media.some(item => item.typeLabel !== 'photo')));
            if (needsRelatedLookup) {
                for (const relatedId of getRelatedTweetIds(tweet)) {
                    if (visited.has(relatedId)) continue;
                    try {
                        const relatedMedia = await fetchTweetMedia(relatedId, { depth: depth + 1, expectsVideo, visited });
                        if (relatedMedia.length) {
                            media = dedupeMedia([...media, ...relatedMedia]);
                            if (!expectsVideo || media.some(item => item.typeLabel !== 'photo')) break;
                        }
                    } catch (error) {
                        console.debug(`${SCRIPT_ID}: related tweet ${relatedId} lookup failed`, error);
                    }
                }
            }
            return media;
        })();

        state.graphRequests.set(postId, request);
        try {
            const media = await request;
            if (media.length) {
                if (state.graphCache.size >= 128) state.graphCache.delete(state.graphCache.keys().next().value);
                state.graphCache.set(postId, media);
            }
            return media;
        } finally {
            state.graphRequests.delete(postId);
        }
    }

    function getTweetResultObject(payload) {
        const raw = payload?.data?.tweetResult?.result;
        return extractTweetResult(raw);
    }

    function extractTweetResult(raw) {
        if (!raw) return null;
        return raw.tweet || raw;
    }

    function pickBestVideoVariant(media) {
        const variants = media?.video_info?.variants?.filter(variant => variant.content_type === 'video/mp4') || [];
        if (!variants.length) return null;
        return variants.reduce((best, current) => ((current.bitrate || 0) > (best.bitrate || 0) ? current : best));
    }

    function createMediaItem(url, typeLabel, ext, extra = {}) {
        return {
            url,
            typeLabel,
            ext,
            ...extra
        };
    }

    function collectDirectGraphMedia(tweet) {
        if (!tweet) return [];

        const mediaItems = [];
        const extEntities = tweet.extended_entities || tweet.legacy?.extended_entities || tweet.legacy?.entities;

        if (Array.isArray(extEntities?.media)) {
            extEntities.media.forEach(media => {
                if (media.type === 'photo' && media.media_url_https) {
                    mediaItems.push(createMediaItem(
                        normalizeImageUrl(media.media_url_https),
                        'photo',
                        getUrlExt(media.media_url_https),
                        { width: media.original_info?.width, height: media.original_info?.height, previewUrl: media.media_url_https }
                    ));
                    return;
                }
                if (media.type === 'animated_gif' || media.type === 'video') {
                    const best = pickBestVideoVariant(media);
                    if (best?.url) {
                        mediaItems.push(createMediaItem(
                            best.url,
                            media.type === 'animated_gif' ? 'gif' : 'video',
                            getUrlExt(best.url) || 'mp4',
                            { bitrate: best.bitrate || 0, width: media.original_info?.width, height: media.original_info?.height, previewUrl: media.media_url_https || media.media_url || '' }
                        ));
                    }
                }
            });
        }

        if (mediaItems.length > 0) return dedupeMedia(mediaItems);

        const unifiedCard = tweet.card?.legacy?.binding_values?.find(entry => entry.key === 'unified_card')?.value?.string_value;
        if (!unifiedCard) return [];

        try {
            const parsed = JSON.parse(unifiedCard);
            Object.values(parsed.media_entities || {}).forEach(media => {
                if (media.type === 'photo' && media.media_url_https) {
                    mediaItems.push(createMediaItem(
                        normalizeImageUrl(media.media_url_https),
                        'photo',
                        getUrlExt(media.media_url_https),
                        { width: media.original_info?.width, height: media.original_info?.height, previewUrl: media.media_url_https }
                    ));
                    return;
                }
                if (media.type === 'animated_gif' || media.type === 'video') {
                    const best = pickBestVideoVariant(media);
                    if (best?.url) {
                        mediaItems.push(createMediaItem(
                            best.url,
                            media.type === 'animated_gif' ? 'gif' : 'video',
                            getUrlExt(best.url) || 'mp4',
                            { bitrate: best.bitrate || 0, width: media.original_info?.width, height: media.original_info?.height, previewUrl: media.media_url_https || media.media_url || '' }
                        ));
                    }
                }
            });
        } catch (error) {
            console.warn(`${SCRIPT_ID}: unified_card parse failed`, error);
        }

        return dedupeMedia(mediaItems);
    }

    function collectGraphMediaFromTweet(rawTweet, visited = new Set()) {
        const tweet = extractTweetResult(rawTweet);
        if (!tweet || visited.has(tweet)) return [];
        visited.add(tweet);

        const mediaItems = [...collectDirectGraphMedia(tweet)];
        const retweeted = tweet.legacy?.retweeted_status_result?.result || tweet.retweeted_status_result?.result;
        if (retweeted) mediaItems.push(...collectGraphMediaFromTweet(retweeted, visited));
        const quoted = tweet.quoted_status_result?.result || tweet.legacy?.quoted_status_result?.result;
        if (quoted) mediaItems.push(...collectGraphMediaFromTweet(quoted, visited));

        return dedupeMedia(mediaItems);
    }

    function collectGraphMedia(payload) {
        return collectGraphMediaFromTweet(getTweetResultObject(payload));
    }

    async function resolveMedia(context, article, onPartial) {
        const dom = article ? collectDomMedia(article) : null;
        const media = dom ? [...dom.images, ...dom.gifs] : [];
        const expectsVideo = dom?.hasVideoPlayer || dom?.videoPlaceholders.length > 0;
        if (!context?.postId || (!expectsVideo && media.length)) return dedupeMedia(media);
        let graph = [];
        let primaryError = null;
        try {
            graph = await fetchTweetMedia(context.postId, { expectsVideo });
        } catch (error) {
            primaryError = error;
        }

        const needsQuoteFallback = !graph.length || (expectsVideo && !graph.some(item => item.typeLabel !== 'photo'));
        if (needsQuoteFallback && article) {
            for (const quoteId of collectQuotePostIds(article, context.postId)) {
                try {
                    const quotedGraph = await fetchTweetMedia(quoteId, { depth: 1, expectsVideo });
                    if (quotedGraph.length) {
                        graph = dedupeMedia([...graph, ...quotedGraph]);
                        primaryError = null;
                        if (!expectsVideo || graph.some(item => item.typeLabel !== 'photo')) break;
                    }
                } catch (error) {
                    console.debug(`${SCRIPT_ID}: DOM quote tweet ${quoteId} lookup failed`, error);
                }
            }
        }

        if (primaryError) {
            if (!media.length) throw primaryError;
            onPartial?.(primaryError);
            return dedupeMedia(media);
        }

        const available = dedupeMedia([...graph, ...media]);
        const missingVideo = dom?.videoPlaceholders.length && !graph.some(item => item.typeLabel === 'video');
        const unresolvedPlayer = expectsVideo && !available.some(item => item.typeLabel !== 'photo');
        if (!graph.length || missingVideo || unresolvedPlayer) state.graphCache.delete(context.postId);
        if (missingVideo || unresolvedPlayer) {
            if (!available.length) throw new Error('GraphQL request failed: missing video');
            onPartial?.();
        }
        return available;
    }

    function getBestSrc(img) {
        if (img?.srcset) {
            const parts = img.srcset
                .split(',')
                .map(item => item.trim().split(' ')[0])
                .filter(Boolean);
            if (parts.length > 0) return parts[parts.length - 1];
        }
        return img?.src || '';
    }

    function collectVisibleBatchMediaItems(profileUserId = getProfileMediaRouteUserId()) {
        const column = document.querySelector('[data-testid="primaryColumn"]') || document.querySelector('main');
        if (!column || !profileUserId) return [];
        const items = [];
        for (const img of column.querySelectorAll('a[href*="/status/"] img[src*="pbs.twimg.com/media/"]')) {
            if (!img.closest('[data-testid="mediaGrid"], [data-testid="mediaGridItem"], [data-testid="cellInnerDiv"], article[data-testid="tweet"], [role="tabpanel"], section[role="region"], [role="list"]')) continue;
            if (img.closest('aside, [role="complementary"], [data-testid="sidebarColumn"], [data-testid="card.wrapper"]')) continue;
            const anchor = img.closest('a[href*="/status/"]');
            const context = parseTweetIdentifiers(anchor.href);
            if (context?.userId.toLowerCase() !== profileUserId.toLowerCase()) continue;
            const url = normalizeImageUrl(getBestSrc(img));
            items.push({
                url, typeLabel: 'photo', ext: getUrlExt(url), previewUrl: img.currentSrc || img.src,
                sourcePostId: context.postId, sourceUserId: context.userId,
                sourceUserName: context.userId, sourcePostTime: ''
            });
        }
        return dedupeMedia(items);
    }

    function getBatchButtonVisualState() {
        if (!state.config.rememberHistory || !state.historyCache.size) return 'idle';
        const items = collectVisibleBatchMediaItems();
        return items.length && items.every(item => isMediaSaved(item.sourcePostId, item)) ? 'done' : 'idle';
    }

    async function collectBatchMediaItemsDuringScroll(progressToast, job) {
        const targets = new Map();
        let stableRounds = 0;
        while (!job.cancelled && getProfileMediaRouteUserId().toLowerCase() === job.profile) {
            const previousCount = targets.size;
            for (const item of collectVisibleBatchMediaItems(job.profile)) targets.set(mediaKey(item), item);
            progressToast.update(getBatchCollectMessage(targets.size));
            stableRounds = targets.size > previousCount ? 0 : stableRounds + 1;
            if (job.finish || stableRounds >= BATCH_SCROLL_IDLE_LIMIT) return Array.from(targets.values());
            window.scrollBy(0, window.innerHeight);
            await sleep(BATCH_SCROLL_DELAY, job.stop?.signal);
        }
        return null;
    }

    function buildBatchArchiveName(mediaItems) {
        const first = mediaItems[0];
        return renderBatchZipTemplate(state.config.batchZipTemplate, {
            userId: first.sourceUserId, userName: first.sourceUserName
        });
    }

    function formatPostTime(postTime) {
        if (!postTime) return '';
        const parsed = dayjs(postTime);
        return parsed.isValid() ? parsed.format('YYYYMMDD_HHmmss') : '';
    }

    function buildFilename(context, media, index, totalCount, template = state.config.filenameTemplate) {
        const tokens = {
            'user-id': sanitizeFilenamePart(context.userId || ''),
            'user-name': sanitizeFilenamePart(context.userName || ''),
            'post-id': sanitizeFilenamePart(context.postId || ''),
            'post-time': sanitizeFilenamePart(formatPostTime(context.postTime || '')),
            'media-type': sanitizeFilenamePart(media.typeLabel || 'media'),
            index: String(index + 1),
            ext: sanitizeFilenamePart(media.ext || 'bin')
        };

        let body = template.replace(/\{([^}]+)\}/g, (match, token) => {
            const value = tokens[token];
            return value === undefined ? '' : value;
        });

        body = sanitizeFilenamePart(body)
            .replace(/_+/g, '_')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/[._\-\s]+$/g, '');

        if (!body) body = `x_media_${context.postId || 'unknown'}`;
        const extension = '.' + (media.ext || 'bin');
        if (body.toLowerCase().endsWith(extension.toLowerCase())) body = body.slice(0, -extension.length);
        if (totalCount > 1 && !/\{index\}/.test(template)) {
            body += `-${index + 1}`;
        }
        return body + extension;
    }

    async function blobToUint8Array(blob) {
        const buffer = await blob.arrayBuffer();
        return new Uint8Array(buffer);
    }

    async function fetchMediaBlob(url, signal, onProgress) {
        const options = {
            signal, onProgress,
            method: 'GET',
            responseType: 'blob',
            idleTimeout: MEDIA_IDLE_TIMEOUT_MS,
            headers: {
                Referer: `${location.origin}/`,
                Origin: location.origin
            }
        };
        const response = await gmFetch(url, options).catch(async error => {
            if (error?.code !== 'MEDIA_START_TIMEOUT') throw error;
            await sleep(500, signal);
            return gmFetch(url, options);
        });
        if (!response.ok) throw new Error(`Media request failed with status ${response.status}`);
        const blob = await response.blob();
        const contentType = String(response.responseHeaders || '').match(/(?:^|\r?\n)content-type:\s*([^\r\n]+)/i)?.[1] || blob.type;
        if (!blob.size || /^(?:text\/|application\/(?:json|xml|problem\+json))/i.test(contentType)) {
            throw Object.assign(new Error(t('activity.invalid')), { code: 'INVALID_MEDIA' });
        }
        return blob;
    }

    function triggerDownload(blob, filename) {
        const anchor = document.createElement('a');
        anchor.href = URL.createObjectURL(blob);
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(anchor.href), 1200);
    }

    async function downloadAsZip(files, archiveName, signal) {
        const zipEntries = Object.create(null);
        for (const file of files) {
            signal?.throwIfAborted();
            zipEntries[file.filename] = await blobToUint8Array(file.blob);
        }
        signal?.throwIfAborted();
        const zipBuffer = await new Promise((resolve, reject) => {
            fflate.zip(zipEntries, { level: 0 }, (error, data) => {
                if (error) reject(error);
                else resolve(data);
            });
        });

        signal?.throwIfAborted();
        triggerDownload(new Blob([zipBuffer], { type: 'application/zip' }), archiveName);
    }

    async function* fetchMediaInOrder(items, progress, signal) {
        const pending = [];
        let current = 0;
        while (current < items.length) {
            signal?.throwIfAborted();
            // Only prefetch photos. Keep large videos and GIFs out of the lookahead window.
            while (pending.length < PARALLEL_PHOTOS && current + pending.length < items.length) {
                const index = current + pending.length;
                const item = items[index];
                if (pending.length && item.typeLabel !== 'photo') break;
                const slot = {};
                slot.result = fetchMediaBlob(item.url, signal, (loaded, total) => {
                    slot.loaded = loaded;
                    slot.total = total;
                    if (index === current) progress.transfer?.(index, items.length, loaded, total);
                }).then(blob => ({ blob }), error => ({ error }));
                pending.push(slot);
                if (item.typeLabel !== 'photo') break;
            }
            const slot = pending.shift();
            progress.transfer?.(current, items.length, slot.loaded, slot.total);
            const result = await slot.result;
            signal?.throwIfAborted();
            yield { item: items[current], index: current, ...result };
            current++;
        }
    }

    async function saveZipParts(items, archiveName, filenameFor, progress, onSaved, onItemError, signal) {
        let files = [];
        let size = 0;
        let part = 1;
        let failures = 0;
        let firstError;
        async function flush(split) {
            const suffix = split || part > 1 ? '-part-' + String(part).padStart(2, '0') : '';
            progress.update(getPackingMessage(files.length));
            try {
                await downloadAsZip(files, archiveName.replace(/\.zip$/i, suffix + '.zip'), signal);
            } catch (error) {
                signal?.throwIfAborted();
                throw Object.assign(new Error(getErrorMessage(error), { cause: error }), { stage: 'pack' });
            }
            const saved = files.map(file => file.item);
            files = [];
            size = 0;
            part++;
            await onSaved(saved);
        }
        for await (const { index, item, blob, error } of fetchMediaInOrder(items, progress, signal)) {
            if (error) {
                if (!onItemError) throw error;
                failures++;
                firstError ??= error;
                onItemError(error, item);
                continue;
            }
            if (files.length && size + blob.size > ZIP_PART_BYTES) await flush(true);
            signal?.throwIfAborted();
            files.push({ blob, filename: filenameFor(item, index), item });
            size += blob.size;
        }
        if (files.length) await flush(false);
        if (firstError && failures === items.length) throw firstError;
        return failures;
    }

    function getErrorMessage(error) {
        const detail = typeof error === 'string' ? error : error?.message;
        const message = typeof detail === 'string' && detail !== '[object Object]' ? detail.trim() : '';
        if (!message) return getLangCode() === 'zh-CN' ? '未知错误' : 'Unknown error';
        if (/failed with status 429/i.test(message) || error?.cause?.status === 429) return t('toast.rateLimit');
        if (/GraphQL request failed/i.test(message)) return getLangCode() === 'zh-CN' ? '推文接口解析失败' : 'Tweet API resolution failed';
        if (/Media request failed with status 401/i.test(message)) return getLangCode() === 'zh-CN' ? '媒体请求被拒绝（401）' : 'Media request denied (401)';
        if (/Media request failed with status 403/i.test(message)) return getLangCode() === 'zh-CN' ? '媒体请求被拒绝（403）' : 'Media request denied (403)';
        if (/Media request failed with status 404/i.test(message)) return getLangCode() === 'zh-CN' ? '媒体资源不存在（404）' : 'Media not found (404)';
        if (/timeout/i.test(message)) return getLangCode() === 'zh-CN' ? '请求超时' : 'Request timed out';
        if (message === 'Network request failed') return getLangCode() === 'zh-CN' ? '网络请求失败' : message;
        if (message === 'Request aborted') return getLangCode() === 'zh-CN' ? '请求已中断' : message;
        return message;
    }

    function getMediaPreviewUrl(item) {
        if (item.previewUrl) return item.previewUrl;
        if (item.typeLabel === 'photo') return item.url;
        return '';
    }

    function describeMediaItem(item, index) {
        const typeText = item.typeLabel === 'video'
            ? t('picker.singleVideo')
            : item.typeLabel === 'gif'
                ? t('picker.singleGif')
                : t('picker.singlePhoto');
        const details = [];
        if (item.width && item.height) details.push(`${item.width}×${item.height}`);
        return {
            title: `${index + 1}. ${typeText}`,
            detail: details.join(' ')
        };
    }

    function mountDialog(modal, dismiss) {
        modal.lang = getLangCode();
        modal.setAttribute('aria-labelledby', MODAL_ID + '-title');
        modal.setAttribute('closedby', 'any');
        document.body.appendChild(modal);
        let startedOutside = false;
        modal.addEventListener('pointerdown', event => {
            startedOutside = event.target === modal;
        });
        modal.addEventListener('click', event => {
            if (event.target === modal && startedOutside) dismiss();
            startedOutside = false;
        });
        modal.addEventListener('cancel', event => {
            event.preventDefault();
            dismiss();
        });
        modal.addEventListener('xedl-dismiss', dismiss);
        modal.addEventListener('close', syncNotices, { once: true });
        modal.showModal();
        syncNotices();
    }

    function historySourcePath(entry) {
        const user = /^[a-z0-9_]{1,15}$/i.test(entry.userId || '') ? entry.userId : '';
        const post = entry.kind === 'failure' ? entry.sourcePostId : entry.postId;
        if (entry.batch) return user ? `/${user}/media` : '';
        if (!/^\d+$/.test(post)) return '';
        return user ? `/${user}/status/${post}` : `/i/web/status/${post}`;
    }

    function renderHistoryRow(entry, formatter) {
        const failed = entry.kind === 'failure';
        const name = entry.userName?.trim() || (entry.userId ? `@${entry.userId}` : '');
        const handle = entry.userId && name !== entry.userId && name !== `@${entry.userId}` ? ` @${entry.userId}` : '';
        const subject = entry.batch ? [t('activity.batch'), name].filter(Boolean).join(' / ') : name + handle || t('activity.post');
        const status = t(`activity.${failed ? 'failedStatus' : entry.complete === false ? 'partial' : 'complete'}`);
        const time = new Date(entry.downloadedAt);
        const timeText = Number.isFinite(time.valueOf()) ? formatter.format(time) : '';
        const reason = failed && entry.stage === 'transfer' && [401, 403, 404, 429].includes(entry.status)
            ? getErrorMessage(`Media request failed with status ${entry.status}`)
            : failed ? t(`activity.${entry.reason}`) + (entry.status ? ` (${entry.status})` : '') : '';
        const detail = failed ? [
            `${t(`activity.${entry.stage}`)}: ${reason}`,
            entry.failedCount > 1 ? `${entry.failedCount} ${t('activity.skipped')}` : ''
        ].filter(Boolean).join(' / ') : entry.mediaCount ? `${entry.mediaCount} ${t('activity.files')}` : '';
        const row = document.createElement('li');
        row.className = 'xedl-history-row';
        const path = historySourcePath(entry);
        row.innerHTML = `
            <span class="xedl-history-subject">${escapeHtml(subject)}</span>
            <span class="xedl-history-state" ${failed ? 'data-failed' : ''}>${escapeHtml(status)}</span>
            <p class="xedl-history-meta">${escapeHtml(timeText)}${timeText && detail ? ' / ' : ''}<span>${escapeHtml(detail)}</span></p>
            ${path ? `<a class="xedl-history-link" href="${escapeHtml(path)}">${t(entry.batch ? 'activity.profile' : 'activity.original')}${iconSvg('open')}</a>` : ''}`;
        return row;
    }

    async function openDownloadHistory(filter = 'all') {
        ensureStyles();
        closeSettings();
        const modal = document.createElement('dialog');
        modal.id = MODAL_ID;
        modal.setAttribute('closedby', 'any');
        modal.innerHTML = `
            <div class="xedl-modal-card xedl-history-card">
                <header class="xedl-history-head">
                    <h2 id="${MODAL_ID}-title" tabindex="-1" autofocus>${t('activity.title')}</h2>
                    <button type="button" class="xedl-dismiss" data-close aria-label="${t('activity.close')}">${iconSvg('close')}</button>
                </header>
                <div class="xedl-history-filters" role="group" aria-label="${t('activity.title')}">
                    <button type="button" class="xedl-history-control" data-filter="all" aria-pressed="${filter === 'all'}">${t('activity.all')}</button>
                    <button type="button" class="xedl-history-control" data-filter="failed" aria-pressed="${filter === 'failed'}">${t('activity.failed')}</button>
                    <input type="search" class="xedl-history-search" aria-label="${t('activity.search')}" placeholder="${t('activity.search')}" disabled>
                </div>
                <p class="xedl-history-message" role="status">${t('activity.loading')}</p>
                <ol class="xedl-history-list" hidden></ol>
                <button type="button" class="xedl-history-control xedl-history-more" hidden>${t('activity.more')}</button>
                <p class="xedl-history-note">${t('activity.summary')}</p>
            </div>`;
        const close = () => { modal.close(); modal.remove(); };
        const message = modal.querySelector('.xedl-history-message');
        const list = modal.querySelector('.xedl-history-list');
        const search = modal.querySelector('.xedl-history-search');
        const more = modal.querySelector('.xedl-history-more');
        const buttons = Array.from(modal.querySelectorAll('[data-filter]'));
        modal.querySelector('[data-close]').addEventListener('click', close);
        mountDialog(modal, close);
        modal.addEventListener('close', () => modal.remove());

        if (!state.config.rememberHistory) {
            message.textContent = t('activity.disabled');
            buttons.forEach(button => { button.disabled = true; });
            return;
        }
        let entries;
        try {
            entries = await readHistory();
        } catch (error) {
            console.warn(SCRIPT_ID, error);
            message.textContent = t('activity.readFailed');
            buttons.forEach(button => { button.disabled = true; });
            return;
        }
        if (!modal.isConnected) return;
        entries.sort((a, b) => String(b.downloadedAt || '').localeCompare(String(a.downloadedAt || '')));
        const formatter = new Intl.DateTimeFormat(getLangCode(), { dateStyle: 'medium', timeStyle: 'short' });
        let shown, offset;
        function appendPage() {
            const rows = document.createDocumentFragment();
            for (const entry of shown.slice(offset, offset + 50)) rows.appendChild(renderHistoryRow(entry, formatter));
            offset += rows.childElementCount;
            list.appendChild(rows);
            more.hidden = offset >= shown.length;
        }
        function render() {
            const query = search.value.trim().toLowerCase().replace(/^@/, '');
            shown = entries.filter(entry => {
                if (filter === 'failed' && entry.kind !== 'failure') return false;
                const id = entry.kind === 'failure' ? entry.sourcePostId : entry.postId;
                return !query || [entry.userName, entry.userId, id].some(value => String(value || '').toLowerCase().includes(query));
            });
            list.replaceChildren();
            offset = 0;
            appendPage();
            list.scrollTop = 0;
            list.hidden = shown.length === 0;
            message.hidden = !list.hidden;
            if (list.hidden) message.textContent = t(query ? 'activity.noMatches' : filter === 'failed' ? 'activity.noFailures' : 'activity.empty');
            buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
        }
        search.disabled = false;
        search.addEventListener('input', render);
        more.addEventListener('click', appendPage);
        buttons.forEach(button => button.addEventListener('click', () => {
            filter = button.dataset.filter;
            render();
        }));
        render();
    }

    function addDownloadHistoryAction(toast, recording) {
        if (state.config.rememberHistory) toast.action(t('activity.detailsLink'), async () => {
            await recording;
            openDownloadHistory('failed');
        }, 'history');
    }

    function showDownloadFailure(error, recording) {
        const toast = showToast(t('toast.failed'), 6500, 'failed', { description: getErrorMessage(error) });
        addDownloadHistoryAction(toast, recording);
    }

    function openMediaPicker(context, items, options = {}) {
        return new Promise(resolve => {
            closeSettings();

            const namespace = options.namespace || 'picker';
            const cancelText = getPickerText(namespace, 'cancel');
            const confirmText = getPickerText(namespace, 'confirm');
            const savedItems = new Set(items.filter(item => isMediaSaved(context?.postId || item.sourcePostId, item)));
            const savedCount = savedItems.size;
            const progress = savedCount ? `${getLangCode() === 'zh-CN' ? '已下载' : 'Downloaded'} ${savedCount}/${items.length}` : '';
            const titleText = getPickerText(namespace, 'title');

            const modal = document.createElement('dialog');
            modal.id = MODAL_ID;

            modal.innerHTML = `
                <div class="xedl-modal-card xedl-picker${options.wide ? ' xedl-modal-card-wide' : ''}">
                    <div class="xedl-title-row">
                        <h2 id="${MODAL_ID}-title" tabindex="-1" autofocus>${escapeHtml(titleText)}</h2>
                        <button type="button" class="xedl-dismiss" id="${MODAL_ID}-cancel" aria-label="${escapeHtml(cancelText)}">${iconSvg('close')}</button>
                    </div>
                    ${options.statsText ? `<div class="xedl-hint">${escapeHtml(options.statsText)}</div>` : ''}
                    <div class="xedl-tools">
                        <label class="xedl-select-all"><input type="checkbox"><span></span></label>
                        ${savedCount && savedCount < items.length ? `<button type="button" class="xedl-btn xedl-btn-ghost" data-unsaved>${t('picker.unsaved')}</button>` : ''}
                        ${progress ? `<span class="xedl-hint">${escapeHtml(progress)}</span>` : ''}
                    </div>
                    <div class="xedl-media-grid" id="${MODAL_ID}-media" role="group" aria-label="${getPickerText(namespace, 'mediaTitle')}"></div>
                    <div class="xedl-actions">
                        ${context ? `<label class="xedl-check"><input type="checkbox" data-zip> ${t('picker.zip')}</label>` : ''}
                        <div class="xedl-actions-group">
                            <button type="button" class="xedl-btn xedl-btn-primary" id="${MODAL_ID}-confirm">${iconSvg('idle')}<span></span></button>
                        </div>
                    </div>
                </div>
            `;

            const mediaContainer = modal.querySelector(`#${MODAL_ID}-media`);
            const tools = modal.querySelector('.xedl-tools');
            const zip = modal.querySelector('[data-zip]');
            let zipPreferred = isMobile && state.config.zipOnMobile;
            const inputs = [];
            const selected = items.map(item => savedCount === items.length || !savedItems.has(item));
            const all = tools.querySelector('input');
            const allLabel = tools.querySelector('span');
            const more = document.createElement('button');
            more.type = 'button';
            more.className = 'xedl-btn xedl-btn-ghost xedl-media-more';
            more.textContent = t('activity.more');
            mediaContainer.appendChild(more);
            function createCard(item, index) {
                const meta = describeMediaItem(item, index);
                const previewUrl = getMediaPreviewUrl(item);
                const saved = savedItems.has(item);

                const card = document.createElement('div');
                card.className = `xedl-media-card${previewUrl ? '' : ' xedl-no-preview'}`;

                const label = document.createElement('label');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.setAttribute('aria-label', [meta.title, meta.detail, saved && t('button.done')].filter(Boolean).join(', '));
                input.dataset.mediaIndex = String(index);
                input.checked = selected[index];
                inputs.push(input);

                const thumb = document.createElement('div');
                thumb.className = 'xedl-media-thumb';
                if (previewUrl) {
                    const image = document.createElement('img');
                    image.alt = '';
                    image.loading = 'lazy';
                    image.decoding = 'async';
                    image.onerror = () => { image.remove(); card.classList.add('xedl-no-preview'); };
                    image.src = previewUrl;
                    thumb.appendChild(image);
                }

                const metaNode = document.createElement('div');
                metaNode.className = 'xedl-media-meta';

                const titleNode = document.createElement('div');
                titleNode.className = 'xedl-media-title';
                titleNode.innerHTML = iconSvg(item.typeLabel === 'video' || item.typeLabel === 'gif' ? item.typeLabel : 'photo');
                titleNode.append(String(index + 1));
                titleNode.title = meta.title;

                metaNode.appendChild(titleNode);
                if (meta.detail) {
                    const descNode = document.createElement('div');
                    descNode.className = 'xedl-media-desc';
                    descNode.textContent = meta.detail;
                    metaNode.appendChild(descNode);
                }
                label.appendChild(input);
                label.appendChild(thumb);
                if (saved) {
                    const chip = document.createElement('span');
                    chip.className = 'xedl-media-chip';
                    chip.textContent = t('button.done');
                    label.appendChild(chip);
                }
                label.appendChild(metaNode);
                card.appendChild(label);
                return card;
            }

            let observer;
            function appendCards() {
                const cards = document.createDocumentFragment();
                const end = Math.min(inputs.length + 48, items.length);
                for (let i = inputs.length; i < end; i++) cards.appendChild(createCard(items[i], i));
                mediaContainer.insertBefore(cards, more);
                more.hidden = end === items.length;
                if (more.hidden) observer?.disconnect();
            }
            appendCards();
            if (!more.hidden) {
                more.addEventListener('click', () => {
                    const next = inputs.length;
                    appendCards();
                    inputs[next].focus();
                });
                if (typeof IntersectionObserver === 'function') {
                    observer = new IntersectionObserver(entries => {
                        if (entries.some(entry => entry.isIntersecting) && modal.isConnected && !more.matches(':focus')) appendCards();
                    }, { root: mediaContainer, rootMargin: '300px' });
                    observer.observe(more);
                }
            }

            const confirmButton = modal.querySelector(`#${MODAL_ID}-confirm`);
            const confirmLabel = confirmButton.querySelector('span');
            let selectedCount = savedCount === items.length ? items.length : items.length - savedCount;
            function updateSelection() {
                confirmButton.disabled = selectedCount === 0;
                all.checked = selectedCount === items.length;
                all.indeterminate = selectedCount > 0 && !all.checked;
                allLabel.textContent = t('picker.selectAll');
                all.title = t(all.checked ? 'picker.clearAll' : 'picker.selectAll');
                if (zip) {
                    zip.disabled = selectedCount < 2;
                    zip.checked = zipPreferred && !zip.disabled;
                }
                const label = zip?.checked ? getPickerText('batchPicker', 'confirm') : confirmText;
                confirmLabel.textContent = `${label} (${selectedCount})`;
            }
            zip?.addEventListener('change', () => {
                zipPreferred = zip.checked;
                updateSelection();
            });
            updateSelection();
            let lastIndex = null;
            function select(index, checked) {
                if (selected[index] === checked) return;
                selected[index] = checked;
                if (inputs[index]) inputs[index].checked = checked;
                selectedCount += checked ? 1 : -1;
            }
            mediaContainer.addEventListener('click', event => {
                const input = event.target.closest('label')?.control;
                if (!input) return;
                const index = Number(input.dataset.mediaIndex);
                if (event.shiftKey && lastIndex !== null) {
                    if (input !== event.target) {
                        event.preventDefault();
                        input.focus({ preventScroll: true });
                        input.checked = !input.checked;
                    }
                    for (let i = Math.min(lastIndex, index); i <= Math.max(lastIndex, index); i++) select(i, input.checked);
                } else if (input !== event.target) {
                    return;
                } else {
                    select(index, input.checked);
                }
                lastIndex = index;
                updateSelection();
            });
            function selectGroup(unsaved) {
                lastIndex = null;
                for (let i = 0; i < items.length; i++) select(i, unsaved ? !savedItems.has(items[i]) : all.checked);
                updateSelection();
            }
            all.addEventListener('change', () => selectGroup(false));
            tools.querySelector('[data-unsaved]')?.addEventListener('click', () => selectGroup(true));

            function closePicker(result) {
                observer?.disconnect();
                modal.close();
                modal.remove();
                resolve(result);
            }

            mountDialog(modal, () => closePicker(null));

            modal.querySelector(`#${MODAL_ID}-cancel`).addEventListener('click', () => closePicker(null));
            confirmButton.addEventListener('click', () => {
                const picked = items.filter((_, i) => selected[i]);
                closePicker({ items: picked, zip: !zip || (zip.checked && picked.length > 1) });
            });
        });
    }

    function getProgressMessage(current, total) {
        const text = getLangCode() === 'zh-CN' ? '正在下载' : 'Downloading';
        return total > 1 ? `${text} ${current}/${total}` : text;
    }

    function getPackingMessage(total) {
        return getLangCode() === 'zh-CN' ? `正在打包 ZIP（${total} 个文件）` : `Packing ZIP (${total} files)`;
    }

    function getButtonStateText(namespace, stateName) {
        if (namespace === 'batchButton') return getBatchButtonText(stateName);
        return t(`button.${stateName}`);
    }

    const BUTTON_ICONS = {
        photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.35"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
        video: '<path fill="currentColor" stroke="none" d="M6 4.8a1.5 1.5 0 0 1 2.25-1.3l12 7.2a1.5 1.5 0 0 1 0 2.6l-12 7.2A1.5 1.5 0 0 1 6 19.2Z"/>',
        gif: '<rect x="1.5" y="4" width="21" height="16" rx="3"/><path d="M9 9H5.5v6H9v-3H8m4-3v6m3.5 0V9H19m-3.5 3h2.75"/>',
        close: '<path d="m6 6 12 12M6 18 18 6"/>',
        open: '<path d="M6 18 18 6M7 6h11v11"/>',
        stop: '<rect x="5.5" y="5.5" width="13" height="13" rx="2.5" stroke="none" fill="currentColor"/>',
        history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
        retry: '<path d="M20.5 10a8.5 8.5 0 1 0-1.1 6M20.5 4v6h-6"/>',
        grid: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.4"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.4"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.4"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.4"/>',
        info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
        cancelled: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
        idle: '<path class="xedl-dl-tray" d="M4.75 15.75v1.75a2 2 0 0 0 2 2h10.5a2 2 0 0 0 2-2v-1.75"/><g class="xedl-dl-arrow"><path d="M12 4.25v9.75"/><path d="m8.25 10.5 3.75 3.75 3.75-3.75"/></g>',
        loading: '<circle cx="12" cy="12" r="8.25" opacity="0.22"/><circle class="xedl-spin-arc" cx="12" cy="12" r="8.25" pathLength="100" stroke-dasharray="30 70"/><g class="xedl-loading-arrow"><path d="M12 8.25v6.5"/><path d="m9.5 12.25 2.5 2.5 2.5-2.5"/></g>',
        done: '<path class="xedl-check-path" pathLength="1" d="m5.5 12.5 4.25 4.25 8.75-9.25"/>',
        partial: '<path d="M5 18.25h14"/><path class="xedl-check-path" pathLength="1" d="m6.75 11.25 3.25 3.25 7.25-7.25"/>',
        failed: '<circle cx="12" cy="12" r="8.25"/><path d="M12 8.25v4.25"/><path d="M12 15.75h.01"/>'
    };

    function setButtonState(button, stateName, namespace = button.dataset.labelNamespace || 'button') {
        const previousState = button.dataset.visualState;
        if (previousState === stateName && button.lang === getLangCode()) return;
        button.dataset.visualState = stateName;
        button.lang = getLangCode();
        button.classList.remove('xedl-state-partial', 'xedl-state-idle', 'xedl-state-loading', 'xedl-state-done', 'xedl-state-failed');
        button.classList.add(`xedl-state-${stateName}`);

        if (previousState && previousState !== stateName) {
            button.dataset.stateEnter = previousState === 'loading' ? stateName : 'swap';
            window.clearTimeout(button._xedlStateTimer);
            button._xedlStateTimer = window.setTimeout(() => {
                delete button.dataset.stateEnter;
            }, 460);
        } else {
            delete button.dataset.stateEnter;
        }

        const iconWrap = button.querySelector('.xedl-icon');
        const label = button.querySelector('.xedl-label');
        if (!iconWrap) return;

        iconWrap.innerHTML = iconSvg(stateName);
        button.setAttribute('aria-busy', String(stateName === 'loading'));
        const text = getButtonStateText(namespace, stateName);
        if (label) label.textContent = text;
        button.setAttribute('aria-label', text);
        button.title = text;
    }

    function createButton(options = {}) {
        const namespace = options.namespace || 'button';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = options.floating ? 'xedl-floating-button xedl-state-idle' : 'xedl-button xedl-state-idle';
        button.dataset.labelNamespace = namespace;
        button.innerHTML = `<span class="xedl-icon"></span>${options.floating ? `<span class="xedl-label">${getButtonStateText(namespace, 'idle')}</span>` : ''}`;
        setButtonState(button, 'idle', namespace);
        return button;
    }

    function profileItemContext(item) {
        return {
            postId: item.sourcePostId, userId: item.sourceUserId,
            userName: item.sourceUserName, postTime: item.sourcePostTime
        };
    }

    async function prepareTweet(context, article) {
        let complete = true;
        let toast;
        const delayed = setTimeout(() => { toast = showToast(t('toast.resolving'), 0, 'loading'); }, 200);
        let media;
        try {
            media = await resolveMedia(context, article, error => {
                complete = false;
                addDownloadHistoryAction(showToast(t('toast.graphFailed'), 6500, 'failed'), markFailure(context, 'resolve', error));
            });
        } finally {
            clearTimeout(delayed);
            toast?.close();
        }
        if (!media.length) {
            showToast(t('toast.noMedia'));
            return null;
        }
        const picked = media.length > 1 ? await openMediaPicker(context, media) : { items: media };
        if (!picked) return null;
        return {
            items: picked.items,
            archive: picked.zip ? sanitizeFilenamePart(context.userId || 'twitter') + '_' + context.postId + '.zip' : '',
            names: new Map(picked.items.map(item => [item, buildFilename(context, item, media.indexOf(item), media.length)])),
            record: saved => markHistory(context, saved, complete ? media : null)
        };
    }

    async function prepareBatch(job) {
        const toast = showToast(getBatchCollectMessage(0), 0, 'loading', { handle: job.profile });
        job.stop = new AbortController();
        toast.action(getLangCode() === 'zh-CN' ? '结束采集并预览' : 'Finish and preview', () => {
            job.finish = true;
            job.stop.abort();
        }, 'grid', true);
        toast.action(t('modal.cancel'), () => {
            job.cancelled = true;
            job.stop.abort();
        }, 'stop');
        let items;
        try {
            items = await collectBatchMediaItemsDuringScroll(toast, job);
        } finally {
            toast.close();
        }
        if (!items) return null;
        if (!items.length) {
            showToast(getBatchEmptyMessage());
            return null;
        }
        const postCount = new Set(items.map(item => item.sourcePostId)).size;
        job.pickerOpen = true;
        const picked = await openMediaPicker(null, items, {
            namespace: 'batchPicker', statsText: getBatchPickerStatsText(postCount, items.length), wide: true
        });
        job.pickerOpen = false;
        if (!picked || job.cancelled) return null;
        return {
            items: picked.items,
            archive: buildBatchArchiveName(picked.items),
            names: new Map(picked.items.map((item, index) => [item, buildFilename(profileItemContext(item), item, index, picked.items.length)])),
            record: saved => markHistory(null, saved)
        };
    }

    async function transferMedia(plan, progress, controller, remaining) {
        const { items, names, archive } = plan;
        const { signal } = controller;
        let firstError;
        const failed = error => { firstError ??= error; };
        async function sent(saved) {
            for (const item of saved) remaining.delete(item);
            await plan.record(saved);
        }
        progress.action(t('modal.cancel'), () => controller.abort(), 'stop');
        if (archive) {
            await saveZipParts(items, archive, item => names.get(item), progress, sent, failed, signal);
        } else {
            for await (const { item, index, blob, error } of fetchMediaInOrder(items, progress, signal)) {
                if (error) {
                    failed(error);
                    continue;
                }
                signal.throwIfAborted();
                triggerDownload(blob, names.get(item));
                await sent([item]);
                if (index < items.length - 1) await sleep(110, signal);
            }
        }
        if (firstError) throw firstError;
    }

    function showRemaining(context, trigger, plan, remaining, error, cancelled, toast) {
        const sent = plan.items.length - remaining.size;
        const zh = getLangCode() === 'zh-CN';
        const title = cancelled ? t('toast.cancelNotice') : sent
            ? (zh ? `${remaining.size} 项下载失败` : `${remaining.size} of ${plan.items.length} failed`) : t('toast.failed');
        const counts = zh ? `已提交 ${sent}/${plan.items.length} 项` : `${sent}/${plan.items.length} sent`;
        const detail = cancelled ? (zh ? `剩余 ${remaining.size} 项` : `${remaining.size} remaining`)
            : [sent ? counts : '', getErrorMessage(error)].filter(Boolean).join(zh ? '，' : '. ');
        toast.show(title, cancelled ? 'cancelled' : 'failed', 15000, detail, context.userId);
        toast.action(t(cancelled ? 'toast.resume' : 'toast.retry'), () => {
            if (context.batch ? state.collection : state.activePosts.has(context.postId)) {
                showToast(t('toast.busy'));
                return;
            }
            toast.close();
            const archive = sent && plan.archive ? plan.archive.replace(/(?:-retry)?\.zip$/i, '-retry.zip') : plan.archive;
            runDownload(context, trigger, () => ({ ...plan, archive, items: [...remaining] }));
        }, cancelled ? 'idle' : 'retry', true);
        if (!cancelled) {
            const stage = error?.stage || 'transfer';
            addDownloadHistoryAction(toast, markFailure(context, stage, error, remaining.size));
        }
    }

    function updateDownloadButtons(context, outcome) {
        if (context.batch) {
            const button = document.getElementById(BATCH_FLOATING_BUTTON_ID);
            if (button) {
                const sameProfile = getProfileMediaRouteUserId().toLowerCase() === context.userId;
                setButtonState(button, sameProfile && outcome ? outcome : getBatchButtonVisualState());
            }
            return;
        }
        for (const button of document.querySelectorAll(`[data-xedl-post="${context.postId}"]`)) {
            setButtonState(button, outcome || historyState(context.postId));
        }
    }

    async function runDownload(context, trigger, prepare) {
        if (context.batch ? state.collection : state.activePosts.has(context.postId)) return;
        const job = { profile: context.userId?.toLowerCase() };
        if (context.batch) state.collection = job;
        else state.activePosts.add(context.postId);
        updateDownloadButtons(context, 'loading');
        const controller = new AbortController();
        let plan, remaining, progress;
        let outcome;
        try {
            plan = await prepare(job);
            if (!plan) return;
            job.transferring = true;
            remaining = new Set(plan.items);
            progress = showToast(t('toast.downloading'), 0, 'loading', { trigger, handle: context.userId });
            await transferMedia(plan, progress, controller, remaining);
            outcome = context.batch || !state.config.rememberHistory ? 'done' : historyState(context.postId);
            progress.show(t('toast.downloadDone'), 'done', 2400, '', context.userId);
        } catch (error) {
            const cancelled = controller.signal.aborted;
            if (!cancelled) outcome = remaining && remaining.size < plan.items.length ? 'partial' : 'failed';
            if (remaining?.size) {
                showRemaining(context, trigger, plan, remaining, error, cancelled, progress);
            } else if (!cancelled) {
                showDownloadFailure(error, markFailure(context, context.batch ? 'collect' : 'resolve', error));
            }
        } finally {
            controller.abort();
            if (context.batch) state.collection = null;
            else state.activePosts.delete(context.postId);
            updateDownloadButtons(context, outcome);
            if (outcome === 'failed') window.setTimeout(() => {
                if (context.batch ? !state.collection : !state.activePosts.has(context.postId)) {
                    updateDownloadButtons(context);
                }
            }, 2600);
            if (context.batch && !job.cancelled && document.activeElement === document.body && trigger.isConnected) {
                trigger.focus({ preventScroll: true });
            }
        }
    }

    function downloadTweetMedia(context, article, triggerButton) {
        if (!context?.postId) return showToast(t('toast.missingTweet'));
        return runDownload(context, triggerButton, () => prepareTweet(context, article));
    }

    function downloadBatchMediaFromProfile(triggerButton) {
        const context = { userId: getProfileMediaRouteUserId().toLowerCase(), batch: true };
        return runDownload(context, triggerButton, prepareBatch);
    }

    function closeSettings() {
        document.getElementById(MODAL_ID)?.dispatchEvent(new Event('xedl-dismiss'));
    }

    function stopEventBubble(event) {
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === 'function') {
            event.stopImmediatePropagation();
        }
    }

    function blockDefaultAndBubble(event) {
        event.preventDefault();
        stopEventBubble(event);
    }

    function bindDownloadMenu(button, settings = openSettings) {
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('contextmenu', event => {
            blockDefaultAndBubble(event);
            openDownloadMenu(button, settings, event);
        }, true);
        button.addEventListener('keydown', event => {
            if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
            blockDefaultAndBubble(event);
            openDownloadMenu(button, settings);
        }, true);
    }

    function openDownloadMenu(button, settings, event) {
        state.closeDownloadMenu?.();
        const menu = document.createElement('div');
        menu.id = `${SCRIPT_ID}-menu`;
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', t('contextMenu.label'));
        const hasPopover = typeof menu.showPopover === 'function';
        if (hasPopover) menu.setAttribute('popover', 'auto');
        const listeners = new AbortController();
        const { signal } = listeners;
        function close(restoreFocus = false) {
            if (signal.aborted) return;
            listeners.abort();
            menu.remove();
            button.setAttribute('aria-expanded', 'false');
            state.closeDownloadMenu = null;
            if (restoreFocus && button.isConnected) button.focus({ preventScroll: true });
        }
        for (const [label, icon, action] of [
            ['history', BUTTON_ICONS.history, () => openDownloadHistory()],
            ['settings', '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.25" fill="var(--xedl-pane)"/><circle cx="15" cy="17" r="2.25" fill="var(--xedl-pane)"/>', settings]
        ]) {
            const item = document.createElement('button');
            item.type = 'button';
            item.tabIndex = -1;
            item.setAttribute('role', 'menuitem');
            item.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>`;
            item.append(t(`contextMenu.${label}`));
            item.addEventListener('click', event => {
                blockDefaultAndBubble(event);
                close(true);
                action();
            });
            menu.appendChild(item);
        }
        const items = Array.from(menu.children);
        const anchor = button.getBoundingClientRect();
        const x = event?.clientX || anchor.left;
        const y = event?.clientY || anchor.bottom;
        menu.style.left = '0px';
        menu.style.top = '0px';
        document.body.appendChild(menu);
        if (hasPopover) {
            menu.showPopover({ source: button });
            menu.addEventListener('toggle', event => { if (event.newState === 'closed') close(); }, { signal });
        } else {
            document.addEventListener('pointerdown', event => { if (!menu.contains(event.target)) close(); }, { capture: true, signal });
        }
        menu.style.left = `${Math.max(8, Math.min(x, document.documentElement.clientWidth - menu.offsetWidth - 8))}px`;
        menu.style.top = `${Math.max(8, Math.min(y, document.documentElement.clientHeight - menu.offsetHeight - 8))}px`;
        button.setAttribute('aria-expanded', 'true');
        state.closeDownloadMenu = close;
        items[0].focus({ preventScroll: true });
        menu.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                blockDefaultAndBubble(event);
                close(true);
            } else if (event.key === 'Tab') {
                close(true);
            } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
                blockDefaultAndBubble(event);
                const index = items.indexOf(document.activeElement);
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
                    : (index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
                items[next].focus({ preventScroll: true });
            }
        }, { signal });
        window.addEventListener('resize', () => close(), { signal });
        window.addEventListener('scroll', () => close(), { capture: true, signal });
    }

    async function warmupTweetMedia(article) {
        if (!article.querySelector('[data-testid="videoPlayer"], img[src*="video_thumb"]')) return;
        const context = getTweetContext(article);
        if (!context?.postId) return;
        try {
            await resolveMedia(context, article);
        } catch (error) {
            console.debug(`${SCRIPT_ID}: warmup failed`, error);
        }
    }

    function bindTemplateEditor(input, tokens, updatePreview) {
        const group = input.parentElement.querySelector('.xedl-tokens');
        for (const token of tokens) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = '{' + token + '}';
            button.title = (getLangCode() === 'zh-CN' ? '插入 ' : 'Insert ') + button.textContent;
            group.appendChild(button);
        }
        group.addEventListener('click', event => {
            if (event.target.tagName !== 'BUTTON') return;
            input.setRangeText(event.target.textContent, input.selectionStart, input.selectionEnd, 'end');
            input.focus();
            updatePreview();
        });
        input.addEventListener('input', updatePreview);
    }

    function openBatchZipSettings() {
        ensureStyles();
        closeSettings();

        const modal = document.createElement('dialog');
        modal.id = MODAL_ID;
        modal.innerHTML = `
            <div class="xedl-modal-card">
                <h2 id="${MODAL_ID}-title" tabindex="-1" autofocus>${getBatchZipModalText('title')}</h2>
                <div class="xedl-field">
                    <label for="${MODAL_ID}-zip-template">${getBatchZipModalText('template')}</label>
                    <textarea id="${MODAL_ID}-zip-template" spellcheck="false"></textarea>
                    <div class="xedl-tokens"></div>
                    <div class="xedl-preview"><strong>${getBatchZipModalText('preview')}</strong> <span id="${MODAL_ID}-zip-preview"></span></div>
                </div>
                <div class="xedl-actions">
                    <div class="xedl-actions-group">
                        <button type="button" class="xedl-btn xedl-btn-ghost" id="${MODAL_ID}-restore">${getBatchZipModalText('restore')}</button>
                    </div>
                    <div class="xedl-actions-group">
                        <button type="button" class="xedl-btn xedl-btn-secondary" id="${MODAL_ID}-cancel">${getBatchZipModalText('cancel')}</button>
                        <button type="button" class="xedl-btn xedl-btn-primary" id="${MODAL_ID}-save">${getBatchZipModalText('save')}</button>
                    </div>
                </div>
            </div>
        `;

        const templateInput = modal.querySelector(`#${MODAL_ID}-zip-template`);
        const preview = modal.querySelector(`#${MODAL_ID}-zip-preview`);
        mountDialog(modal, closeModal);

        function closeModal() {
            modal.close();
            modal.remove();
        }

        function updatePreview() {
            preview.textContent = renderBatchZipTemplate(templateInput.value || DEFAULT_BATCH_ZIP_TEMPLATE, {
                userId: 'sample_user',
                userName: 'Sample User'
            });
        }

        templateInput.value = state.config.batchZipTemplate || DEFAULT_BATCH_ZIP_TEMPLATE;
        updatePreview();

        bindTemplateEditor(templateInput, ['user-id', 'user-name'], updatePreview);

        modal.querySelector(`#${MODAL_ID}-restore`).addEventListener('click', () => {
            templateInput.value = DEFAULT_BATCH_ZIP_TEMPLATE;
            updatePreview();
        });

        modal.querySelector(`#${MODAL_ID}-cancel`).addEventListener('click', closeModal);
        modal.querySelector(`#${MODAL_ID}-save`).addEventListener('click', () => {
            saveConfig({
                ...state.config,
                batchZipTemplate: templateInput.value.trim() || DEFAULT_BATCH_ZIP_TEMPLATE
            });
            showToast(getBatchZipModalText('saved'), 2400, 'done');
            closeModal();
        });
    }

    function openSettings() {
        ensureStyles();
        closeSettings();

        const modal = document.createElement('dialog');
        modal.id = MODAL_ID;
        modal.innerHTML = `
            <div class="xedl-modal-card">
                <h2 id="${MODAL_ID}-title" tabindex="-1" autofocus>${t('modal.title')}</h2>
                <div class="xedl-field">
                    <label for="${MODAL_ID}-template">${t('modal.template')}</label>
                    <textarea id="${MODAL_ID}-template" spellcheck="false"></textarea>
                    <div class="xedl-tokens"></div>
                    <div class="xedl-preview"><strong>${t('modal.preview')}</strong> <span id="${MODAL_ID}-preview"></span></div>
                </div>
                <div class="xedl-check-row">
                    <label class="xedl-check"><input id="${MODAL_ID}-remember" type="checkbox" /> <span>${t('modal.rememberHistory')}</span></label>
                    <label class="xedl-check"><input id="${MODAL_ID}-zip" type="checkbox" /> <span>${t('modal.zipOnMobile')}</span></label>
                    <label class="xedl-check"><input id="${MODAL_ID}-views" type="checkbox" /> <span>${t('modal.showViewCounts')}</span></label>
                </div>
                <div class="xedl-actions">
                    <div class="xedl-actions-group">
                        <button type="button" class="xedl-btn xedl-btn-ghost" id="${MODAL_ID}-restore">${t('modal.restore')}</button>
                        <button type="button" class="xedl-btn xedl-btn-ghost" id="${MODAL_ID}-clear">${t('modal.clearHistory')}</button>
                    </div>
                    <div class="xedl-actions-group">
                        <button type="button" class="xedl-btn xedl-btn-secondary" id="${MODAL_ID}-cancel">${t('modal.cancel')}</button>
                        <button type="button" class="xedl-btn xedl-btn-primary" id="${MODAL_ID}-save">${t('modal.save')}</button>
                    </div>
                </div>
            </div>
        `;

        const templateInput = modal.querySelector(`#${MODAL_ID}-template`);
        const rememberInput = modal.querySelector(`#${MODAL_ID}-remember`);
        const zipInput = modal.querySelector(`#${MODAL_ID}-zip`);
        const viewsInput = modal.querySelector(`#${MODAL_ID}-views`);
        const preview = modal.querySelector(`#${MODAL_ID}-preview`);
        mountDialog(modal, closeModal);

        function closeModal() {
            modal.close();
            modal.remove();
        }

        function updatePreview() {
            const sample = {
                userId: 'sample_user',
                userName: 'Sample User',
                postId: '1900000000000000000',
                postTime: '2026-04-02T12:34:56.000Z'
            };
            preview.textContent = buildFilename(sample, { typeLabel: 'photo', ext: 'jpg' }, 0, 1,
                templateInput.value || DEFAULT_FILENAME_TEMPLATE);
        }

        templateInput.value = state.config.filenameTemplate;
        rememberInput.checked = state.config.rememberHistory;
        zipInput.checked = state.config.zipOnMobile;
        viewsInput.checked = state.config.showViewCounts;
        updatePreview();

        bindTemplateEditor(templateInput, ['user-id', 'user-name', 'post-id', 'post-time', 'media-type', 'index', 'ext'], updatePreview);

        modal.querySelector(`#${MODAL_ID}-restore`).addEventListener('click', () => {
            templateInput.value = DEFAULT_FILENAME_TEMPLATE;
            rememberInput.checked = DEFAULT_CONFIG.rememberHistory;
            zipInput.checked = DEFAULT_CONFIG.zipOnMobile;
            viewsInput.checked = DEFAULT_CONFIG.showViewCounts;
            updatePreview();
        });

        modal.querySelector(`#${MODAL_ID}-clear`).addEventListener('click', clearHistory);

        modal.querySelector(`#${MODAL_ID}-cancel`).addEventListener('click', closeModal);
        modal.querySelector(`#${MODAL_ID}-save`).addEventListener('click', async () => {
            const nextConfig = {
                filenameTemplate: templateInput.value.trim() || DEFAULT_FILENAME_TEMPLATE,
                batchZipTemplate: state.config.batchZipTemplate || DEFAULT_BATCH_ZIP_TEMPLATE,
                rememberHistory: rememberInput.checked,
                showViewCounts: viewsInput.checked,
                zipOnMobile: zipInput.checked
            };
            const rememberChanged = state.config.rememberHistory !== nextConfig.rememberHistory;
            saveConfig(nextConfig);
            if (rememberChanged) {
                if (nextConfig.rememberHistory) {
                    try {
                        await loadHistoryCache();
                    } catch (error) {
                        console.warn(SCRIPT_ID, error);
                        showToast(t('toast.historyFailed'));
                    }
                } else {
                    state.historyCache.clear();
                    showToast(t('toast.historyDisabled'));
                }
            }
            processAll();
            showToast(t('toast.settingsSaved'), 2400, 'done');
            closeModal();
        });
    }

    function syncPostButton(button, postId) {
        if (button.dataset.xedlPost !== postId) button.dataset.xedlPost = postId || '';
        setButtonState(button, state.activePosts.has(postId) ? 'loading' : historyState(postId));
    }

    // X omits viewCount on the action buttons but still supplies tweet.views.
    // Stay within this row, never fetch individual posts or follow quoted tweets.
    function readTimelineViews(bar, postId) {
        try {
            const node = bar.wrappedJSObject || bar;
            const key = Object.keys(node).find(name => name.startsWith('__reactFiber$'));
            if (!key) return;
            let fiber = node[key];
            const props = node[key.replace('Fiber', 'Props')];
            if (props && fiber?.memoizedProps !== props && fiber?.alternate?.memoizedProps === props) {
                fiber = fiber.alternate;
            }
            for (let depth = 0; fiber && depth < 16; depth++, fiber = fiber.return) {
                const tweet = fiber.memoizedProps?.tweet;
                const post = tweet?.retweeted_status || tweet;
                if (post?.id_str !== postId) continue;
                if (post.views?.state !== 'EnabledWithCount') return;
                const raw = post.views.count;
                const count = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
                return Number.isSafeInteger(count) && count >= 0 ? count : undefined;
            }
        } catch {
            // Some script managers isolate page objects. Downloads still work.
        }
    }

    const viewFormatters = new Map();
    const viewsByBar = new WeakMap();

    function placeViewCount(entry) {
        const anchor = entry.compact ? entry.timeLink : entry.likeSlot;
        if (entry.badge.previousElementSibling !== anchor) anchor.after(entry.badge);
    }

    function syncTimelineViews(article, bar, like) {
        const previous = viewsByBar.get(bar);
        const existing = article.querySelector('.xedl-views');
        const timeLink = article.querySelector('a[href*="/status/"] time')?.closest('a');
        const postId = parseTweetIdentifiers(timeLink?.href)?.postId;
        let count;
        if (state.config.showViewCounts && like && postId && parseTweetIdentifiers(location.href)?.postId !== postId &&
            !bar.querySelector('a[href*="/analytics"]')) {
            count = readTimelineViews(bar, postId);
        }
        if (count == null) {
            existing?.remove();
            viewsByBar.delete(bar);
            return;
        }

        let likeSlot = like;
        while (likeSlot.parentElement !== bar) likeSlot = likeSlot.parentElement;
        const badge = existing || document.createElement('span');
        if (!existing) {
            badge.className = 'xedl-views';
            badge.innerHTML = `<span role="img"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                aria-hidden="true"><path d="M4 12v9M9.3 3v18M14.7 7v14M20 10v11"/></svg><span></span></span>`;
        }
        const lang = getLangCode();
        const zh = lang === 'zh-CN';
        if (!viewFormatters.has(lang)) {
            viewFormatters.set(lang, {
                full: new Intl.NumberFormat(lang),
                compact: new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 })
            });
        }
        const formatters = viewFormatters.get(lang);
        const full = formatters.full.format(count);
        const label = zh ? `${full} 次查看` : `${full} ${count === 1 ? 'view' : 'views'}`;
        const content = badge.firstElementChild;
        if (content.title !== label) {
            content.title = label;
            content.setAttribute('aria-label', label);
            content.lastElementChild.textContent = count < (zh ? 10000 : 1000) ? full : formatters.compact.format(count);
        }
        const entry = { badge, timeLink, likeSlot, compact: previous?.compact || false };
        viewsByBar.set(bar, entry);
        placeViewCount(entry);
        return !previous;
    }

    // Narrow timelines can run out of room for counts. Use the avatar column
    // only when it exists, leaving full-width detail rows alone.
    const actionBarObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
        const changes = [];
        for (const { target: bar, contentRect } of entries) {
            if (!bar.isConnected || !contentRect.width) continue;
            const item = bar.querySelector(':scope > .xedl-action-item');
            const views = viewsByBar.get(bar);
            let useGutter = false;
            if (item && contentRect.width < 340) {
                const article = bar.closest('article');
                const style = getComputedStyle(bar);
                if (article && style.position !== 'static') {
                    const post = article.getBoundingClientRect();
                    const row = bar.getBoundingClientRect();
                    const space = style.direction === 'rtl' ? post.right - row.right : row.left - post.left;
                    useGutter = space >= 48;
                }
            }
            // Allow four counter columns alongside Grok, bookmark, share and download.
            if (views) views.compact = contentRect.width < 425;
            changes.push([item, useGutter, views]);
        }
        for (const [item, useGutter, views] of changes) {
            item?.classList.toggle('xedl-in-gutter', useGutter);
            if (views) placeViewCount(views);
        }
    }) : null;

    function syncTimelineBar(article) {
        const like = article.querySelector('[role="group"] :is([data-testid="like"], [data-testid="unlike"])');
        const bar = like?.closest('[role="group"]') || article.querySelector('div[role="group"]');
        if (!bar || bar.closest('article') !== article) {
            article.querySelector('.xedl-views')?.remove();
            return;
        }
        const addedViews = syncTimelineViews(article, bar, like);
        const addedButton = createTimelineButton(article, bar);
        if (addedViews || addedButton) {
            // A late control needs an initial measurement even if the bar didn't resize.
            actionBarObserver?.unobserve(bar);
            actionBarObserver?.observe(bar);
        } else if (!viewsByBar.has(bar) && !bar.querySelector('.xedl-action-item')) {
            actionBarObserver?.unobserve(bar);
        }
    }

    function createTimelineButton(article, actionGroup) {
        const existingButton = actionGroup.querySelector('.xedl-button');
        if (existingButton) {
            if (!quickHasMedia(article) && !existingButton.classList.contains('xedl-state-loading')) {
                existingButton.closest('.xedl-action-item')?.remove();
                return;
            }
            syncPostButton(existingButton, getTweetContext(article)?.postId);
            return;
        }
        if (!quickHasMedia(article)) return;
        const context = getTweetContext(article);
        if (!context) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'xedl-action-item';
        const button = createButton();
        wrapper.appendChild(button);
        actionGroup.appendChild(wrapper);
        syncPostButton(button, context.postId);

        button.addEventListener('mouseenter', () => {
            warmupTweetMedia(article);
        }, { passive: true });

        button.addEventListener('click', event => {
            blockDefaultAndBubble(event);
            downloadTweetMedia(getTweetContext(article), article, button);
        }, true);

        bindDownloadMenu(button);
        return true;
    }

    function findActiveMediaArticle() {
        const tweetId = parseTweetIdentifiers(location.href)?.postId;
        if (!tweetId) return null;
        return Array.from(document.querySelectorAll('article')).find(article => {
            const context = getTweetContext(article);
            return context?.postId === tweetId;
        }) || null;
    }

    function upsertFloatingButton() {
        const mediaRoute = isMediaViewRoute();
        const existingWrap = document.getElementById(FLOATING_BUTTON_ID)?.parentElement;
        if (!mediaRoute) {
            existingWrap?.remove();
            return;
        }

        if (existingWrap) {
            const existingButton = existingWrap.querySelector('.xedl-floating-button');
            if (existingButton) syncPostButton(existingButton, parseTweetIdentifiers(location.href)?.postId);
            return;
        }

        const wrap = document.createElement('div');
        wrap.className = 'xedl-floating-wrap';
        const button = createButton({ floating: true });
        button.id = FLOATING_BUTTON_ID;
        wrap.appendChild(button);
        document.body.appendChild(wrap);

        const context = parseTweetIdentifiers(location.href);
        if (context) syncPostButton(button, context.postId);

        button.addEventListener('click', event => {
            blockDefaultAndBubble(event);
            const activeArticle = findActiveMediaArticle();
            const context = activeArticle ? getTweetContext(activeArticle) : parseTweetIdentifiers(location.href);
            downloadTweetMedia(context, activeArticle, button);
        }, true);

        bindDownloadMenu(button);
    }

    function upsertBatchFloatingButton() {
        const existingWrap = document.getElementById(BATCH_FLOATING_BUTTON_ID)?.parentElement;
        if (!isProfileMediaRoute()) {
            existingWrap?.remove();
            return;
        }

        if (existingWrap) {
            const existingButton = existingWrap.querySelector('.xedl-floating-button');
            if (existingButton) setButtonState(existingButton, state.collection ? 'loading' : getBatchButtonVisualState());
            return;
        }

        const wrap = document.createElement('div');
        wrap.className = 'xedl-batch-floating-wrap';
        const button = createButton({ floating: true, namespace: 'batchButton' });
        button.id = BATCH_FLOATING_BUTTON_ID;
        wrap.appendChild(button);
        document.body.appendChild(wrap);

        setButtonState(button, state.collection ? 'loading' : getBatchButtonVisualState());

        button.addEventListener('click', event => {
            blockDefaultAndBubble(event);
            downloadBatchMediaFromProfile(button);
        }, true);

        bindDownloadMenu(button, openBatchZipSettings);
    }

    function processAll(articles = document.querySelectorAll('article')) {
        ensureStyles();
        for (const article of articles) {
            if (article.isConnected) syncTimelineBar(article);
        }
        upsertFloatingButton();
        upsertBatchFloatingButton();
    }

    function scheduleProcess(articles) {
        if (state.collection && !state.collection.transferring && state.collection.profile !== getProfileMediaRouteUserId().toLowerCase()) {
            state.collection.cancelled = true;
            state.collection.stop?.abort();
            if (state.collection.pickerOpen) closeSettings();
        }
        if (articles) {
            for (const article of articles) state.dirtyArticles.add(article);
        } else {
            state.refreshAll = true;
        }
        if (state.processingScheduled) return;
        state.processingScheduled = true;
        window.setTimeout(() => {
            state.processingScheduled = false;
            processAll(state.refreshAll ? undefined : state.dirtyArticles);
            state.dirtyArticles.clear();
            state.refreshAll = false;
        }, 40);
    }

    function isOwnInjectedNode(node) {
        if (!(node instanceof Element)) return false;
        if (node.id && node.id.startsWith(SCRIPT_ID)) return true;
        if (typeof node.className === 'string' && node.className.startsWith('xedl-')) return true;
        return Boolean(node.closest(`#${MODAL_ID}, #${TOAST_CONTAINER_ID}, .xedl-action-item, .xedl-views, .xedl-floating-wrap, .xedl-batch-floating-wrap`));
    }

    function registerMenuCommands() {
        if (typeof GM_registerMenuCommand !== 'function') return;
        GM_registerMenuCommand(t('menu.openHistory'), () => openDownloadHistory());
        GM_registerMenuCommand(t('menu.openSettings'), openSettings);
        GM_registerMenuCommand(t('menu.clearHistory'), clearHistory);
    }

    function observePage() {
        const articleSelector = 'article';
        const relevant = 'img, video, time, a[href*="/status/"], div[role="group"], [data-testid="videoPlayer"], [data-testid="like"], [data-testid="unlike"]';
        let previousPath = location.pathname;
        const observer = new MutationObserver(mutations => {
            if (location.pathname !== previousPath) {
                previousPath = location.pathname;
                scheduleProcess();
                return;
            }
            const changed = new Set();
            let profileMediaChanged = false;
            for (const mutation of mutations) {
                if (mutation.attributeName === 'href' && !mutation.target.querySelector('time')) continue;
                if (isOwnInjectedNode(mutation.target)) continue;
                const nodes = [...mutation.addedNodes, ...mutation.removedNodes]
                    .filter(node => node instanceof Element && !isOwnInjectedNode(node));
                if (mutation.type !== 'attributes' && !nodes.length) continue;
                const parent = mutation.target.closest?.(articleSelector);
                if (parent) {
                    if (!changed.has(parent) && (mutation.type === 'attributes' ||
                        nodes.some(node => node.matches(relevant) || (node.childElementCount && node.querySelector(relevant))))) {
                        changed.add(parent);
                    }
                } else {
                    for (const node of nodes) {
                        if (!node.isConnected) continue;
                        if (node.matches(articleSelector)) changed.add(node);
                        else if (node.childElementCount) node.querySelectorAll(articleSelector).forEach(article => changed.add(article));
                    }
                }
                if (!profileMediaChanged && !state.collection && isProfileMediaRoute()) {
                    const column = 'main, [data-testid="primaryColumn"]';
                    if (mutation.target.closest?.(column)) {
                        profileMediaChanged = mutation.type === 'attributes' || nodes.some(node =>
                            node.matches('img, a[href*="/status/"]') || node.querySelector('img[src*="pbs.twimg.com/media/"]'));
                    } else {
                        profileMediaChanged = nodes.some(node => node.matches(column) || node.querySelector(column));
                    }
                }
            }
            if (changed.size || profileMediaChanged) scheduleProcess(changed);
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'poster', 'href'] });

        window.addEventListener('load', () => scheduleProcess());
        window.navigation?.addEventListener('currententrychange', () => scheduleProcess());
        window.addEventListener('popstate', () => scheduleProcess());
        window.addEventListener('hashchange', () => scheduleProcess());

        const originalPushState = history.pushState;
        history.pushState = function patchedPushState() {
            const result = originalPushState.apply(this, arguments);
            scheduleProcess();
            return result;
        };

        const originalReplaceState = history.replaceState;
        history.replaceState = function patchedReplaceState() {
            const result = originalReplaceState.apply(this, arguments);
            scheduleProcess();
            return result;
        };
    }

    async function init() {
        ensureStyles();
        registerMenuCommands();
        observePage();
        scheduleProcess();
        try {
            await loadHistoryCache();
            scheduleProcess();
        } catch (error) {
            console.warn(SCRIPT_ID, error);
        }
    }

    init().catch(error => {
        console.error(`${SCRIPT_ID}: initialization failed`, error);
    });
})();
