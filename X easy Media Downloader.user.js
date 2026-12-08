// ==UserScript==
// @name         X easy Media Downloader
// @name:en      X easy Media Downloader
// @name:zh-CN   X easy Media Downloader
// @name:zh-TW   X easy Media Downloader
// @description  Save X/Twitter photos, videos and GIFs, resume individual items, and export profile photos as ZIP archives.
// @description:en Save X/Twitter photos, videos and GIFs, resume individual items, and export profile photos as ZIP archives.
// @description:zh-CN 保存 X/Twitter 帖子的图片、视频和 GIF，按项续下，将个人主页图片批量打包为 ZIP，支持自定义文件名。
// @description:zh-TW 儲存 X/Twitter 貼文的圖片、影片與 GIF，接續下載尚未儲存的項目，將個人頁面圖片打包為 ZIP，並自訂檔名。
// @version      1.3.1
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
        zipOnMobile: true
    });

    const LANG = {
        'zh-CN': {
            button: { idle: '下载媒体', loading: '下载中', partial: '已下载部分媒体', done: '已下载', failed: '下载失败' },
            menu: {
                openSettings: 'X_easyDownload: 打开设置',
                clearHistory: 'X_easyDownload: 清空下载历史'
            },
            modal: {
                title: 'X_easyDownload 设置',
                template: '文件名模板',

                rememberHistory: '记录本地下载历史',
                zipOnMobile: '移动端多媒体打包为 ZIP',
                preview: '文件名预览',
                restore: '恢复默认',
                clearHistory: '清空历史',
                cancel: '取消',
                save: '保存'
            },
            picker: {
                title: '选择下载内容',
                mediaTitle: '媒体列表',
                cancel: '取消',
                confirm: '开始下载',
                selectNone: '至少选择一个媒体文件',
                singleVideo: '视频',
                singleGif: 'GIF',
                singlePhoto: '图片'
            },
            toast: {
                noMedia: '当前推文没有可下载媒体',
                resolving: '正在解析媒体资源…',
                downloading: '开始下载',
                downloadDone: '下载完成',
                downloadFailed: '下载失败，请稍后重试',
                downloadFailedReason: '下载失败：',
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
                clearHistory: 'X_easyDownload: Clear download history'
            },
            modal: {
                title: 'X_easyDownload Settings',
                template: 'File name template',

                rememberHistory: 'Remember local download history',
                zipOnMobile: 'Package multi-media downloads as ZIP on mobile',
                preview: 'Preview',
                restore: 'Restore defaults',
                clearHistory: 'Clear history',
                cancel: 'Cancel',
                save: 'Save'
            },
            picker: {
                title: 'Choose media to download',
                mediaTitle: 'Media',
                cancel: 'Cancel',
                confirm: 'Download',
                selectNone: 'Select at least one media item',
                singleVideo: 'Video',
                singleGif: 'GIF',
                singlePhoto: 'Photo'
            },
            toast: {
                noMedia: 'No downloadable media found for this tweet',
                resolving: 'Resolving media…',
                downloading: 'Starting download',
                downloadDone: 'Download complete',
                downloadFailed: 'Download failed. Try again later.',
                downloadFailedReason: 'Download failed:',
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
        return document.documentElement.lang?.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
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
                done: '批量已完成',
                failed: '批量失败'
            }[stateName] || '批量下载';
        }
        return {
            idle: 'Batch download',
            loading: 'Batch downloading',
            done: 'Batch ready',
            failed: 'Batch failed'
        }[stateName] || 'Batch download';
    }

    function getPickerText(namespace, key) {
        if (namespace !== 'batchPicker') return t(`picker.${key}`);
        if (getLangCode() === 'zh-CN') {
            return {
                title: '选择批量下载内容',
                mediaTitle: '已采集媒体',
                cancel: '取消',
                confirm: '下载 ZIP',
                selectAll: '全选',
                clearAll: '清空选择'
            }[key] || '';
        }
        return {
            title: 'Choose media to archive',
            mediaTitle: 'Collected media',
            cancel: 'Cancel',
            confirm: 'Download ZIP',
            selectAll: 'Select all',
            clearAll: 'Clear selection'
        }[key] || '';
    }

    function getBatchCollectMessage(tweetCount) {
        return getLangCode() === 'zh-CN'
            ? `已采集图片：${tweetCount}`
            : `Images collected: ${tweetCount}`;
    }

    function getBatchResolveMessage(current, total, mediaCount) {
        return getLangCode() === 'zh-CN'
            ? `正在解析媒体：${current}/${total} 条推文，${mediaCount} 个媒体`
            : `Resolving media: ${current}/${total} tweets, ${mediaCount} media items`;
    }

    function getBatchPackingMessage(fileCount) {
        return getLangCode() === 'zh-CN'
            ? `正在打包 ZIP（${fileCount} 个文件）`
            : `Packing ZIP (${fileCount} files)`;
    }

    function getBatchPickerStatsText(tweetCount, mediaCount) {
        return getLangCode() === 'zh-CN'
            ? `已采集 ${tweetCount} 条推文，共 ${mediaCount} 个媒体`
            : `Collected ${tweetCount} tweets, ${mediaCount} media items`;
    }

    function getBatchEmptyMessage() {
        return getLangCode() === 'zh-CN'
            ? '当前媒体页没有可下载媒体'
            : 'No downloadable media found on this media page';
    }

    function getBatchPreparingMessage() {
        return getLangCode() === 'zh-CN'
            ? '正在准备批量下载'
            : 'Preparing batch download';
    }

    function getBatchDoneMessage() {
        return getLangCode() === 'zh-CN'
            ? '批量 ZIP 下载完成'
            : 'Batch ZIP download complete';
    }

    function getBatchPartialFailedMessage(successCount, failedCount) {
        return getLangCode() === 'zh-CN'
            ? `已下载 ${successCount} 个媒体，失败 ${failedCount} 个`
            : `Downloaded ${successCount} media items, ${failedCount} failed`;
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

        return `${body}.zip`;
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

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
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
            let request;
            let idleTimer;
            let loaded = 0;
            let finished = false;
            function finish(settle, value) {
                if (finished) return;
                finished = true;
                clearTimeout(idleTimer);
                settle(value);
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
                    request.abort();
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
                } : undefined,
                onload: response => {
                    finish(resolve, {
                        ok: response.status >= 200 && response.status < 300,
                        status: response.status,
                        response,
                        async json() {
                            return response.response;
                        },
                        async blob() {
                            return response.response instanceof Blob ? response.response : new Blob([response.response]);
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
            if (options.idleTimeout && !finished) resetIdleTimer();
        });
    }

    function ensureStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            :root {
                --xedl-blue: #1da1f2; --xedl-ink: #0f1419; --xedl-muted: #536471; --xedl-border: rgb(117 117 117 / 32%);
                --xedl-pane: #fafafa; --xedl-pane-glass: rgb(250 250 250 / 86%);
                --xedl-control: rgb(241 241 241 / 78%); --xedl-rim: rgb(255 255 255 / 46%);
                --xedl-glint: rgb(255 255 255 / 16%); --xedl-focus: #006faa;
                --xedl-action: #0f1419; --xedl-on-action: #fff; --xedl-field: rgb(255 255 255 / 66%);
                --xedl-shadow: rgb(0 0 0 / 12%); --xedl-scheme: light;
            }
            :is(html[style*="color-scheme: dark"], html[data-color-mode="dark"], [data-theme="dark"]) {
                --xedl-ink: #f2f2f2; --xedl-muted: #b0b0b0; --xedl-border: rgb(209 209 209 / 25%);
                --xedl-pane: #191919; --xedl-pane-glass: rgb(25 25 25 / 89%);
                --xedl-control: rgb(54 54 54 / 72%); --xedl-rim: rgb(255 255 255 / 16%);
                --xedl-glint: rgb(255 255 255 / 7%); --xedl-focus: #59b9ff;
                --xedl-action: #eff3f4; --xedl-on-action: #0f1419; --xedl-field: rgb(10 10 10 / 55%);
                --xedl-shadow: rgb(0 0 0 / 30%); --xedl-scheme: dark;
            }
            article div[role="group"]:has(> .xedl-action-item) { min-height: 32px; }
            .xedl-action-item { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; margin-inline-start: 4px; flex: 0 0 auto; overflow-anchor: none; contain: layout style paint; }
            .xedl-button, .xedl-floating-button {
                box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
                font: inherit; cursor: pointer; color: var(--xedl-ink); border: 1px solid var(--xedl-border);
                background: linear-gradient(155deg, var(--xedl-glint), transparent 56%), var(--xedl-control);
                box-shadow: inset 0 1px 0 var(--xedl-rim);
                transition: transform 140ms ease, color 140ms ease, border-color 140ms ease;
            }
            .xedl-button { width: 32px; height: 32px; border-radius: 50%; padding: 0; }
            .xedl-button:hover, .xedl-floating-button:hover { color: var(--xedl-focus); border-color: currentColor; }
            .xedl-button:active, .xedl-floating-button:active, .xedl-btn:active { transform: scale(.96); }
            .xedl-button:focus-visible, .xedl-floating-button:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: -3px; }
            :is(.xedl-button,.xedl-floating-button):is(.xedl-state-done,.xedl-state-partial) { color: var(--xedl-focus); }
            .xedl-state-loading { cursor: progress; }
            :is(.xedl-button,.xedl-floating-button).xedl-state-failed { color: #c7473e; }
            .xedl-button svg, .xedl-floating-button svg { width: 20px; height: 20px; display: block; }
            .xedl-icon, .xedl-icon *, .xedl-label { pointer-events: none; user-select: none; }
            .xedl-floating-wrap { position: fixed; z-index: 2147483640; left: 16px; top: 50%; transform: translateY(-50%); overflow-anchor: none; }
            .xedl-batch-floating-wrap { position: fixed; z-index: 2147483640; left: 66.666vw; bottom: 24px; transform: translateX(-50%); overflow-anchor: none; }
            .xedl-floating-button { min-width: 44px; height: 44px; padding: 0 15px; border-radius: 999px;
                background-color: var(--xedl-pane); box-shadow: inset 0 1px 0 var(--xedl-rim), 0 2px 6px var(--xedl-shadow); }
            .xedl-floating-button span { font-size: 13px; font-weight: 600; }
            #${TOAST_CONTAINER_ID} { position: fixed; right: 20px; bottom: 20px; display: flex; flex-direction: column; gap: 8px; z-index: 2147483646; pointer-events: none; }
            .xedl-toast { min-width: 220px; max-width: 360px; background: rgba(15, 20, 25, 0.92); color: #fff; border-radius: 14px; padding: 12px 14px; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.24); font-size: 13px; line-height: 1.45; opacity: 0; transform: translateY(8px); transition: opacity 0.18s ease, transform 0.18s ease; }
            .xedl-toast-action { display: block; pointer-events: auto; font: inherit; margin-top: 8px; cursor: pointer; }
            .xedl-toast.xedl-visible { opacity: 1; transform: translateY(0); }
            #${MODAL_ID} { position: fixed; inset: 0; z-index: 2147483645; display: flex; align-items: flex-start; justify-content: center; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; box-sizing: border-box; background: transparent; padding: 20px; overflow-y: auto; }
            #${MODAL_ID}::backdrop { background: rgba(15, 20, 25, 0.56); }
            .xedl-modal-card {
                box-sizing: border-box; color-scheme: var(--xedl-scheme); color: var(--xedl-ink); width: min(580px, 100%);
                max-height: calc(100% - 4px); overflow: auto; padding: 24px; margin: auto 0;
                border: 1px solid var(--xedl-border); border-radius: 24px; background: linear-gradient(145deg, var(--xedl-glint), transparent 52%), var(--xedl-pane);
                box-shadow: inset 0 1px 0 var(--xedl-rim), inset 0 0 0 1px var(--xedl-glint), 0 2px 4px var(--xedl-shadow), 0 14px 38px var(--xedl-shadow);
            }
            .xedl-modal-card.xedl-modal-card-wide { width: min(1100px, 100%); display: flex; flex-direction: column; overflow: hidden; }
            @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
                .xedl-modal-card, .xedl-floating-button { background-color: var(--xedl-pane-glass);
                    -webkit-backdrop-filter: blur(10px) saturate(1.06); backdrop-filter: blur(10px) saturate(1.06); }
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
            .xedl-field button:focus-visible, .xedl-check input:focus-visible, .xedl-btn:focus-visible { outline: 2px solid var(--xedl-focus); outline-offset: 2px; }
            .xedl-modal-card input[type="checkbox"] { accent-color: var(--xedl-focus); }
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
            .xedl-media-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 10px; }
            .xedl-modal-card.xedl-modal-card-wide .xedl-field { flex: 1 1 auto; min-height: 0; margin-bottom: 0; }
            .xedl-modal-card.xedl-modal-card-wide .xedl-media-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); overflow-y: auto; padding-right: 6px; min-height: 0; max-height: calc(100vh - 260px); }
            .xedl-media-card { position: relative; border: 1px solid rgba(83, 100, 113, 0.24); border-radius: 18px; overflow: hidden; background: rgba(0, 0, 0, 0.03); min-height: 160px; }
            .xedl-media-card label { display: block; cursor: pointer; height: 100%; }
            .xedl-media-card input { position: absolute; top: 12px; left: 12px; width: 18px; height: 18px; margin: 0; z-index: 2; }
            .xedl-media-thumb { position: absolute; inset: 0; }
            .xedl-media-thumb img { width: 100%; height: 100%; object-fit: cover; }
            .xedl-media-thumb::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(15,20,25,0.06) 0%, rgba(15,20,25,0.55) 100%); }
            .xedl-media-meta { position: absolute; left: 0; right: 0; bottom: 0; display: grid; gap: 4px; padding: 14px 14px 12px; color: #fff; z-index: 1; }
            .xedl-media-title { font-size: 13px; font-weight: 700; }
            .xedl-media-desc { font-size: 12px; line-height: 1.4; opacity: 0.92; }
            .xedl-media-chip { position: absolute; top: 10px; right: 10px; z-index: 2; font-size: 12px; font-weight: 700; border-radius: 999px; padding: 5px 8px; background: rgba(15, 20, 25, 0.75); color: #fff; }
            .xedl-media-card.xedl-no-preview { min-height: 120px; }
            .xedl-media-card.xedl-no-preview .xedl-media-thumb { background: linear-gradient(135deg, rgba(29,155,240,0.16), rgba(15,20,25,0.14)); }
            .xedl-media-card.xedl-no-preview .xedl-media-thumb::after { background: linear-gradient(180deg, rgba(15,20,25,0.08) 0%, rgba(15,20,25,0.38) 100%); }
            .xedl-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 20px; }
            .xedl-modal-card.xedl-modal-card-wide .xedl-actions { margin-top: 16px; flex: 0 0 auto; }
            .xedl-actions-group { display: flex; gap: 10px; flex-wrap: wrap; }
            .xedl-btn { border: 1px solid transparent; border-radius: 999px; font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; padding: 9px 16px; transition: transform 0.18s ease, opacity 0.18s ease; }
            .xedl-btn:hover:not(:disabled) { border-color: var(--xedl-focus); }
            .xedl-btn:disabled { opacity: .5; cursor: default; }
            .xedl-btn-primary { background: linear-gradient(165deg, var(--xedl-glint), transparent 36%), var(--xedl-action); color: var(--xedl-on-action); box-shadow: 0 1px 2px var(--xedl-shadow); }
            .xedl-btn-secondary { background: transparent; border-color: var(--xedl-border); color: inherit; }
            .xedl-btn-ghost { background: transparent; color: var(--xedl-muted); }
            .xedl-media-card:has(:focus-visible) { outline: 2px solid var(--xedl-focus); outline-offset: -3px; }
            .xedl-media-card:has(input:not(:checked)) .xedl-media-thumb { opacity: .55; }
            @media (max-width: 600px) {
                .xedl-modal-card { padding: 18px; border-radius: 20px; }
                .xedl-batch-floating-wrap { left: 50%; bottom: max(18px, env(safe-area-inset-bottom)); }
            }
            @media (prefers-reduced-motion: reduce) {
                .xedl-button, .xedl-floating-button, .xedl-btn, .xedl-toast { transition: none; }
            }
            @media (prefers-reduced-transparency: reduce), (forced-colors: active) {
                .xedl-modal-card, .xedl-floating-button { background: var(--xedl-pane); -webkit-backdrop-filter: none; backdrop-filter: none; }
            }
        `;
        document.documentElement.appendChild(style);
    }

    function ensureToastContainer() {
        let container = document.getElementById(TOAST_CONTAINER_ID);
        if (container) return container;
        container = document.createElement('div');
        container.id = TOAST_CONTAINER_ID;
        document.body.appendChild(container);
        return container;
    }

    function showToast(message, duration = 2400) {
        ensureStyles();
        const container = ensureToastContainer();
        const toast = document.createElement('div');
        toast.setAttribute('role', 'status');
        toast.className = 'xedl-toast';
        const status = document.createElement('span');
        status.textContent = message;
        toast.appendChild(status);
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('xedl-visible'));
        let timer = null;

        const api = {
            action(label, handler) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'xedl-toast-action';
                button.textContent = label;
                button.onclick = () => { handler(); button.disabled = true; };
                toast.appendChild(button);
            },
            update(nextMessage, nextDuration = duration) {
                status.textContent = nextMessage;
                if (timer) {
                    window.clearTimeout(timer);
                    timer = null;
                }
                if (nextDuration > 0) {
                    timer = window.setTimeout(() => api.close(), nextDuration);
                }
            },
            close() {
                if (timer) {
                    window.clearTimeout(timer);
                    timer = null;
                }
                toast.classList.remove('xedl-visible');
                window.setTimeout(() => toast.remove(), 180);
            }
        };

        if (duration > 0) {
            timer = window.setTimeout(() => api.close(), duration);
        }

        return api;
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
        const db = await openDB();
        const entries = await new Promise((resolve, reject) => {
            const transaction = db.transaction(STORE_NAME, 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
        if (!state.config.rememberHistory) return;
        for (const entry of entries) {
            if (!state.historyCache.has(entry.postId)) state.historyCache.set(entry.postId, entry);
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
        if (!state.config.rememberHistory || !context?.postId || !items.length) return;
        function merge(previous) {
            const keys = new Set([...(previous?.mediaKeys || []), ...items.map(mediaKey)]);
            return { ...previous, ...context, downloadedAt: new Date().toISOString(), mediaCount: keys.size,
                mediaKeys: [...keys], complete: knownMedia ? knownMedia.every(item => keys.has(mediaKey(item))) : !!previous?.complete };
        }
        const entry = merge(state.historyCache.get(context.postId));
        state.historyCache.set(context.postId, entry);
        try {
            const db = await openDB();
            await new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                const store = tx.objectStore(STORE_NAME);
                const read = store.get(context.postId);
                let updated;
                read.onsuccess = () => {
                    updated = merge({ ...entry, mediaKeys: [...entry.mediaKeys, ...(read.result?.mediaKeys || [])],
                        complete: entry.complete || read.result?.complete });
                    store.put(updated);
                };
                tx.oncomplete = () => {
                    if (state.historyCache.get(context.postId) === entry) state.historyCache.set(context.postId, updated);
                    resolve();
                };
                tx.onabort = () => reject(tx.error);
            });
        } catch (error) {
            if (!state.historyWarningShown) showToast(t('toast.historyFailed'));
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
            showToast(t('toast.historyCleared'));
        } catch (error) {
            console.warn(SCRIPT_ID, error);
            showToast(t('toast.historyFailed'));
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
        const match = url.match(/^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/([^/?#]+)\/status\/(\d+)/i);
        if (!match) return null;
        return { userId: match[1], postId: match[2] };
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

    function hasQuoteCandidate(article, mainPostId) {
        return Array.from(article.querySelectorAll('a[href*="/status/"]')).some(anchor => {
            const parsed = parseTweetIdentifiers(anchor.href);
            return parsed && parsed.postId !== mainPostId;
        });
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

    async function fetchTweetMedia(postId) {
        if (state.graphCache.has(postId)) return state.graphCache.get(postId);
        if (state.graphRequests.has(postId)) return state.graphRequests.get(postId);

        const variables = {
            tweetId: postId,
            withCommunity: false,
            includePromotedContent: false,
            withVoice: false
        };

        const url = encodeURI(
            `https://${host}/i/api/graphql/${GRAPHQL.queryId}/${GRAPHQL.operationName}?variables=${JSON.stringify(variables)}&features=${JSON.stringify(GRAPHQL.features)}&fieldToggles=${JSON.stringify(GRAPHQL.fieldToggles)}`
        );

        const request = gmFetch(url, {
            method: 'GET',
            headers: createApiHeaders(),
            responseType: 'json'
        }).then(async res => {
            if (!res.ok) throw new Error(`GraphQL request failed with status ${res.status}`);
            const payload = await res.json();
            const tweet = getTweetResultObject(payload);
            if (payload?.errors?.length || !(tweet?.legacy || tweet?.extended_entities || tweet?.card)) {
                throw new Error('GraphQL request failed: missing tweet data');
            }
            return collectGraphMediaFromTweet(tweet);
        });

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

    function collectGraphMediaFromTweet(tweet) {
        if (!tweet) return [];

        const mediaItems = [];
        const extEntities = tweet.extended_entities || tweet.legacy?.extended_entities;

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

    function collectGraphMedia(payload) {
        return collectGraphMediaFromTweet(getTweetResultObject(payload));
    }

    async function resolveMedia(context, article, onPartial) {
        const dom = article ? collectDomMedia(article) : null;
        const media = dom ? [...dom.images, ...dom.gifs] : [];
        const expectsVideo = dom?.hasVideoPlayer || dom?.videoPlaceholders.length > 0;
        if (!context?.postId || (!expectsVideo && media.length)) return dedupeMedia(media);
        let graph;
        try {
            graph = await fetchTweetMedia(context.postId);
        } catch (error) {
            if (!media.length) throw error;
            onPartial?.();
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
            progressToast.update(getBatchCollectMessage(targets.size), 0);
            stableRounds = targets.size > previousCount ? 0 : stableRounds + 1;
            if (job.finish || stableRounds >= BATCH_SCROLL_IDLE_LIMIT) return Array.from(targets.values());
            window.scrollBy(0, window.innerHeight);
            await sleep(BATCH_SCROLL_DELAY);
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

    async function fetchMediaBlob(url) {
        const options = {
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
            await sleep(500);
            return gmFetch(url, options);
        });
        if (!response.ok) throw new Error(`Media request failed with status ${response.status}`);
        return response.blob();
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

    async function downloadAsZip(files, archiveName) {
        const zipEntries = Object.create(null);
        for (const file of files) {
            zipEntries[file.filename] = await blobToUint8Array(file.blob);
        }

        const zipBuffer = await new Promise((resolve, reject) => {
            fflate.zip(zipEntries, { level: 0 }, (error, data) => {
                if (error) reject(error);
                else resolve(data);
            });
        });

        triggerDownload(new Blob([zipBuffer], { type: 'application/zip' }), archiveName);
    }

    async function saveZipParts(items, archiveName, filenameFor, progress, onSaved, allowPartial = false) {
        let files = [];
        let size = 0;
        let part = 1;
        let failures = 0;
        async function flush(split) {
            const suffix = split || part > 1 ? '-part-' + String(part).padStart(2, '0') : '';
            progress.update(getPackingMessage(files.length), 0);
            await downloadAsZip(files, archiveName.replace(/\.zip$/i, suffix + '.zip'));
            const saved = files.map(file => file.item);
            files = [];
            size = 0;
            part++;
            await onSaved(saved);
        }
        for (const [index, item] of items.entries()) {
            progress.update(getProgressMessage(index, items.length), 0);
            let blob;
            try {
                blob = await fetchMediaBlob(item.url);
            } catch (error) {
                if (!allowPartial) throw error;
                failures++;
                console.warn(SCRIPT_ID, error);
                continue;
            }
            if (files.length && size + blob.size > ZIP_PART_BYTES) await flush(true);
            files.push({ blob, filename: filenameFor(item, index), item });
            size += blob.size;
        }
        if (files.length) await flush(false);
        if (failures === items.length) throw new Error(t('toast.downloadFailed'));
        return failures;
    }

    function getErrorMessage(error) {
        const detail = typeof error === 'string' ? error : error?.message;
        const message = typeof detail === 'string' && detail !== '[object Object]' ? detail.trim() : '';
        if (!message) return getLangCode() === 'zh-CN' ? '未知错误' : 'Unknown error';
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

    function togglePickerSelection(mediaContainer, checked) {
        mediaContainer.querySelectorAll('input[type="checkbox"]').forEach(input => {
            input.checked = checked;
        });
    }

    function mountDialog(modal, dismiss) {
        modal.setAttribute('aria-labelledby', MODAL_ID + '-title');
        document.body.appendChild(modal);
        modal.addEventListener('cancel', event => {
            event.preventDefault();
            dismiss();
        });
        modal.addEventListener('xedl-dismiss', dismiss);
        modal.showModal();
    }

    function openMediaPicker(context, items, options = {}) {
        return new Promise(resolve => {
            closeSettings();

            const namespace = options.namespace || 'picker';
            const cancelText = getPickerText(namespace, 'cancel');
            const confirmText = getPickerText(namespace, 'confirm');
            const savedCount = items.filter(item => isMediaSaved(context?.postId || item.sourcePostId, item)).length;
            const progress = savedCount ? `${getLangCode() === 'zh-CN' ? '已下载' : 'Downloaded'} ${savedCount}/${items.length}` : '';
            const titleText = [getPickerText(namespace, 'title'), progress].filter(Boolean).join(' — ');
            const mediaTitleText = getPickerText(namespace, 'mediaTitle');

            const modal = document.createElement('dialog');
            modal.id = MODAL_ID;

            modal.innerHTML = `
                <div class="xedl-modal-card${options.wide ? ' xedl-modal-card-wide' : ''}">
                    <h2 id="${MODAL_ID}-title">${escapeHtml(titleText)}</h2>
                    <div class="xedl-field">
                        <label>${escapeHtml(mediaTitleText)}</label>
                        ${options.statsText ? `<div class="xedl-hint">${escapeHtml(options.statsText)}</div>` : ''}
                        <div class="xedl-media-grid" id="${MODAL_ID}-media"></div>
                    </div>
                    <div class="xedl-actions">
                        <div class="xedl-actions-group" id="${MODAL_ID}-actions-left"></div>
                        <div class="xedl-actions-group">
                            <button type="button" class="xedl-btn xedl-btn-secondary" id="${MODAL_ID}-cancel">${escapeHtml(cancelText)}</button>
                            <button type="button" class="xedl-btn xedl-btn-primary" id="${MODAL_ID}-confirm">${escapeHtml(confirmText)}</button>
                        </div>
                    </div>
                </div>
            `;

            const mediaContainer = modal.querySelector(`#${MODAL_ID}-media`);
            const leftActions = modal.querySelector(`#${MODAL_ID}-actions-left`);
            items.forEach((item, index) => {
                const meta = describeMediaItem(item, index);
                const previewUrl = getMediaPreviewUrl(item);
                const saved = isMediaSaved(context?.postId || item.sourcePostId, item);

                const card = document.createElement('div');
                card.className = `xedl-media-card${previewUrl ? '' : ' xedl-no-preview'}`;

                const label = document.createElement('label');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.dataset.mediaIndex = String(index);
                input.checked = savedCount === items.length || !saved;

                const thumb = document.createElement('div');
                thumb.className = 'xedl-media-thumb';
                if (previewUrl) {
                    const image = document.createElement('img');
                    image.alt = '';
                    image.loading = 'lazy';
                    image.decoding = 'async';
                    image.src = previewUrl;
                    thumb.appendChild(image);
                }

                const metaNode = document.createElement('div');
                metaNode.className = 'xedl-media-meta';

                const titleNode = document.createElement('div');
                titleNode.className = 'xedl-media-title';
                titleNode.textContent = meta.title;

                const descNode = document.createElement('div');
                descNode.className = 'xedl-media-desc';
                descNode.textContent = meta.detail;

                metaNode.appendChild(titleNode);
                if (meta.detail) metaNode.appendChild(descNode);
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
                mediaContainer.appendChild(card);
            });

            const confirmButton = modal.querySelector(`#${MODAL_ID}-confirm`);
            function updateSelection(count) {
                confirmButton.disabled = count === 0;
                confirmButton.textContent = `${confirmText} (${count})`;
            }
            let selectedCount = savedCount === items.length ? items.length : items.length - savedCount;
            updateSelection(selectedCount);
            mediaContainer.addEventListener('change', event => {
                if (!event.target.matches('input[type="checkbox"]')) return;
                selectedCount += event.target.checked ? 1 : -1;
                updateSelection(selectedCount);
            });
            function selectAll(checked) {
                togglePickerSelection(mediaContainer, checked);
                selectedCount = checked ? items.length : 0;
                updateSelection(selectedCount);
            }
            if (options.enableBulkActions) {
                const selectAllButton = document.createElement('button');
                selectAllButton.type = 'button';
                selectAllButton.className = 'xedl-btn xedl-btn-ghost';
                selectAllButton.textContent = getPickerText(namespace, 'selectAll');
                selectAllButton.addEventListener('click', () => selectAll(true));

                const clearAllButton = document.createElement('button');
                clearAllButton.type = 'button';
                clearAllButton.className = 'xedl-btn xedl-btn-ghost';
                clearAllButton.textContent = getPickerText(namespace, 'clearAll');
                clearAllButton.addEventListener('click', () => selectAll(false));

                leftActions.appendChild(selectAllButton);
                leftActions.appendChild(clearAllButton);
            }

            function closePicker(result) {
                modal.close();
                modal.remove();
                resolve(result);
            }

            mountDialog(modal, () => closePicker(null));

            modal.addEventListener('click', event => {
                if (event.target === modal) closePicker(null);
            });

            modal.querySelector(`#${MODAL_ID}-cancel`).addEventListener('click', () => closePicker(null));
            confirmButton.addEventListener('click', () => {
                const selectedIndexes = Array.from(mediaContainer.querySelectorAll('input[type="checkbox"]:checked'))
                    .map(node => Number(node.getAttribute('data-media-index')))
                    .filter(Number.isFinite);

                closePicker(selectedIndexes.map(index => items[index]).filter(Boolean));
            });
        });
    }

    function getProgressMessage(done, total) {
        return getLangCode() === 'zh-CN' ? `正在下载 ${done}/${total}` : `Downloading ${done}/${total}`;
    }

    function getPackingMessage(total) {
        return getLangCode() === 'zh-CN' ? `正在打包 ZIP（${total} 个文件）` : `Packing ZIP (${total} files)`;
    }

    function getButtonStateText(namespace, stateName) {
        if (namespace === 'batchButton') return getBatchButtonText(stateName);
        return t(`button.${stateName}`);
    }

    const BUTTON_PATHS = {
        idle: 'M12 3.75v10.5m-4-4 4 4 4-4M5 15.5v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2',
        loading: 'M12 4a8 8 0 1 1-7.4 5M12 7.5V12l3 2',
        done: 'm5 12 4.5 4.5L19 7',
        partial: 'M5 18h14m-12-7 3 3 6-6',
        failed: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16m0 4v4m0 3v.1'
    };

    function setButtonState(button, stateName, namespace = button.dataset.labelNamespace || 'button') {
        if (button.dataset.visualState === stateName && button.lang === getLangCode()) return;
        button.dataset.visualState = stateName;
        button.lang = getLangCode();
        button.classList.remove('xedl-state-partial', 'xedl-state-idle', 'xedl-state-loading', 'xedl-state-done', 'xedl-state-failed');
        button.classList.add(`xedl-state-${stateName}`);

        const iconWrap = button.querySelector('.xedl-icon');
        const label = button.querySelector('.xedl-label');
        if (!iconWrap) return;

        iconWrap.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${BUTTON_PATHS[stateName]}"/></svg>`;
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

    async function downloadTweetMedia(context, article, triggerButton) {
        if (!context?.postId) {
            showToast(t('toast.missingTweet'));
            return;
        }

        if (state.activePosts.has(context.postId)) return;
        state.activePosts.add(context.postId);
        setButtonState(triggerButton, 'loading');
        let progressToast = showToast(t('toast.resolving'), 0);

        try {
            let complete = true;
            const media = await resolveMedia(context, article, () => {
                complete = false;
                showToast(t('toast.graphFailed'));
            });
            if (!media.length) {
                setButtonState(triggerButton, historyState(context.postId));
                progressToast.close();
                showToast(t('toast.noMedia'));
                return;
            }

            let selectedItems = media;

            if (media.length > 1) {
                progressToast.close();
                const picked = await openMediaPicker(context, media);
                if (!picked) {
                    setButtonState(triggerButton, historyState(context.postId));
                    return;
                }
                selectedItems = picked;
                progressToast = showToast(t('toast.downloading'), 0);
            }

            const filenameFor = item => buildFilename(context, item, media.indexOf(item), media.length);
            const record = items => markHistory(context, items, complete ? media : null);
            if (selectedItems.length > 1 && isMobile && state.config.zipOnMobile) {
                const archiveName = sanitizeFilenamePart(context.userId || 'twitter') + '_' + context.postId + '.zip';
                await saveZipParts(selectedItems, archiveName, filenameFor, progressToast, record);
            } else {
                for (const [index, item] of selectedItems.entries()) {
                    progressToast.update(getProgressMessage(index, selectedItems.length), 0);
                    triggerDownload(await fetchMediaBlob(item.url), filenameFor(item));
                    await record([item]);
                    progressToast.update(getProgressMessage(index + 1, selectedItems.length), 0);
                    await sleep(110);
                }
            }
            setButtonState(triggerButton, state.config.rememberHistory ? historyState(context.postId) : 'done');
            progressToast.close();
            showToast(t('toast.downloadDone'));
        } catch (error) {
            console.error(`${SCRIPT_ID}: download failed`, error);
            setButtonState(triggerButton, 'failed');
            progressToast.close();
            showToast(`${t('toast.downloadFailedReason')} ${getErrorMessage(error)}`);
            window.setTimeout(() => {
                if (triggerButton.isConnected && triggerButton.dataset.visualState === 'failed') scheduleProcess();
            }, 2600);
        } finally {
            state.activePosts.delete(context.postId);
        }
    }

    async function downloadBatchMediaFromProfile(triggerButton) {
        if (state.collection) return;
        const job = { profile: getProfileMediaRouteUserId().toLowerCase(), finish: false, cancelled: false };
        state.collection = job;
        triggerButton.disabled = true;
        setButtonState(triggerButton, 'loading', 'batchButton');

        let progressToast = showToast(getBatchCollectMessage(0), 0);

        try {
            progressToast.action(getLangCode() === 'zh-CN' ? '结束采集并预览' : 'Finish and preview', () => { job.finish = true; });
            const items = await collectBatchMediaItemsDuringScroll(progressToast, job);
            if (items === null) {
                progressToast.close();
                setButtonState(triggerButton, getBatchButtonVisualState(), 'batchButton');
                return;
            }
            if (!items.length) {
                progressToast.close();
                setButtonState(triggerButton, getBatchButtonVisualState(), 'batchButton');
                showToast(getBatchEmptyMessage());
                return;
            }

            progressToast.close();
            const uniquePostIds = new Set(items.map(item => item.sourcePostId).filter(Boolean));
            job.pickerOpen = true;
            const pickedItems = await openMediaPicker(null, items, {
                namespace: 'batchPicker',
                statsText: getBatchPickerStatsText(uniquePostIds.size, items.length),
                enableBulkActions: true,
                wide: true
            });

            job.pickerOpen = false;
            if (!pickedItems || job.cancelled) {
                setButtonState(triggerButton, getBatchButtonVisualState(), 'batchButton');
                return;
            }

            progressToast = showToast(getBatchPreparingMessage(), 0);

            const contextFor = item => ({
                postId: item.sourcePostId, userId: item.sourceUserId,
                userName: item.sourceUserName, postTime: item.sourcePostTime
            });
            const failedCount = await saveZipParts(pickedItems, buildBatchArchiveName(pickedItems),
                (item, index) => buildFilename(contextFor(item), item, index, pickedItems.length),
                progressToast, async saved => {
                    for (const item of saved) await markHistory(contextFor(item), [item]);
                }, true);
            progressToast.close();
            setButtonState(triggerButton, 'done', 'batchButton');
            processAll();
            showToast(failedCount > 0 ? getBatchPartialFailedMessage(pickedItems.length - failedCount, failedCount) : getBatchDoneMessage());
        } catch (error) {
            console.error(`${SCRIPT_ID}: batch download failed`, error);
            progressToast.close();
            setButtonState(triggerButton, 'failed', 'batchButton');
            showToast(`${t('toast.downloadFailedReason')} ${getErrorMessage(error)}`);
            window.setTimeout(() => {
                if (triggerButton.isConnected) setButtonState(triggerButton, getBatchButtonVisualState(), 'batchButton');
            }, 2600);
        } finally {
            if (state.collection === job) state.collection = null;
            triggerButton.disabled = false;
            if (!job.cancelled && document.activeElement === document.body && triggerButton.isConnected) {
                triggerButton.focus({ preventScroll: true });
            }
        }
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

    async function warmupTweetMedia(article) {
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
        modal.addEventListener('click', event => {
            if (event.target === modal) closeModal();
        });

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
            showToast(getBatchZipModalText('saved'));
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
        updatePreview();

        bindTemplateEditor(templateInput, ['user-id', 'user-name', 'post-id', 'post-time', 'media-type', 'index', 'ext'], updatePreview);
        modal.addEventListener('click', event => {
            if (event.target === modal) closeModal();
        });

        modal.querySelector(`#${MODAL_ID}-restore`).addEventListener('click', () => {
            templateInput.value = DEFAULT_FILENAME_TEMPLATE;
            rememberInput.checked = DEFAULT_CONFIG.rememberHistory;
            zipInput.checked = DEFAULT_CONFIG.zipOnMobile;
            updatePreview();
        });

        modal.querySelector(`#${MODAL_ID}-clear`).addEventListener('click', clearHistory);

        modal.querySelector(`#${MODAL_ID}-cancel`).addEventListener('click', closeModal);
        modal.querySelector(`#${MODAL_ID}-save`).addEventListener('click', async () => {
            const nextConfig = {
                filenameTemplate: templateInput.value.trim() || DEFAULT_FILENAME_TEMPLATE,
                batchZipTemplate: state.config.batchZipTemplate || DEFAULT_BATCH_ZIP_TEMPLATE,
                rememberHistory: rememberInput.checked,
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
            showToast(t('toast.settingsSaved'));
            closeModal();
        });
    }

    function createTimelineButton(article) {
        const actionGroup = article.querySelector('div[role="group"]');
        if (!actionGroup) return;
        const existingButton = actionGroup.querySelector('.xedl-button');
        if (existingButton) {
            if (!quickHasMedia(article) && !existingButton.classList.contains('xedl-state-loading')) {
                existingButton.closest('.xedl-action-item')?.remove();
                return;
            }
            if (!existingButton.classList.contains('xedl-state-loading')) {
                const currentContext = getTweetContext(article);
                setButtonState(existingButton, historyState(currentContext?.postId));
            }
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
        setButtonState(button, historyState(context.postId));

        button.addEventListener('mouseenter', () => {
            warmupTweetMedia(article);
        }, { passive: true });

        button.addEventListener('click', event => {
            blockDefaultAndBubble(event);
            downloadTweetMedia(getTweetContext(article), article, button);
        }, true);

        button.addEventListener('contextmenu', event => {
            blockDefaultAndBubble(event);
            openSettings();
        }, true);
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
            if (existingButton && !existingButton.classList.contains('xedl-state-loading')) {
                const currentContext = parseTweetIdentifiers(location.href);
                setButtonState(existingButton, historyState(currentContext?.postId));
            }
            return;
        }

        const wrap = document.createElement('div');
        wrap.className = 'xedl-floating-wrap';
        const button = createButton({ floating: true });
        button.id = FLOATING_BUTTON_ID;
        wrap.appendChild(button);
        document.body.appendChild(wrap);

        const context = parseTweetIdentifiers(location.href);
        if (context) setButtonState(button, historyState(context.postId));

        button.addEventListener('click', event => {
            blockDefaultAndBubble(event);
            const activeArticle = findActiveMediaArticle();
            const context = activeArticle ? getTweetContext(activeArticle) : parseTweetIdentifiers(location.href);
            downloadTweetMedia(context, activeArticle, button);
        }, true);

        button.addEventListener('contextmenu', event => {
            blockDefaultAndBubble(event);
            openSettings();
        }, true);
    }

    function upsertBatchFloatingButton() {
        const existingWrap = document.getElementById(BATCH_FLOATING_BUTTON_ID)?.parentElement;
        if (!isProfileMediaRoute()) {
            existingWrap?.remove();
            return;
        }

        if (existingWrap) {
            const existingButton = existingWrap.querySelector('.xedl-floating-button');
            if (existingButton && !existingButton.classList.contains('xedl-state-loading')) {
                setButtonState(existingButton, getBatchButtonVisualState(), 'batchButton');
            }
            return;
        }

        const wrap = document.createElement('div');
        wrap.className = 'xedl-batch-floating-wrap';
        const button = createButton({ floating: true, namespace: 'batchButton' });
        button.id = BATCH_FLOATING_BUTTON_ID;
        wrap.appendChild(button);
        document.body.appendChild(wrap);

        setButtonState(button, getBatchButtonVisualState(), 'batchButton');

        button.addEventListener('click', event => {
            blockDefaultAndBubble(event);
            downloadBatchMediaFromProfile(button);
        }, true);

        button.addEventListener('contextmenu', event => {
            blockDefaultAndBubble(event);
            openBatchZipSettings();
        }, true);
    }

    function processAll(articles = document.querySelectorAll('article')) {
        ensureStyles();
        for (const article of articles) {
            if (article.isConnected) createTimelineButton(article);
        }
        upsertFloatingButton();
        upsertBatchFloatingButton();
    }

    function scheduleProcess(articles) {
        if (state.collection && state.collection.profile !== getProfileMediaRouteUserId().toLowerCase()) {
            state.collection.cancelled = true;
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
        if (node.classList && Array.from(node.classList).some(name => name.startsWith('xedl-'))) return true;
        return Boolean(node.closest(`#${MODAL_ID}, #${TOAST_CONTAINER_ID}, .xedl-action-item, .xedl-floating-wrap, .xedl-batch-floating-wrap`));
    }

    function registerMenuCommands() {
        if (typeof GM_registerMenuCommand !== 'function') return;
        GM_registerMenuCommand(t('menu.openSettings'), openSettings);
        GM_registerMenuCommand(t('menu.clearHistory'), clearHistory);
    }

    function observePage() {
        const articleSelector = 'article';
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
                if (isOwnInjectedNode(mutation.target)) continue;
                const nodes = [...mutation.addedNodes, ...mutation.removedNodes]
                    .filter(node => node instanceof Element && !isOwnInjectedNode(node));
                if (mutation.type !== 'attributes' && !nodes.length) continue;
                const parent = mutation.target.closest?.(articleSelector);
                if (parent) {
                    changed.add(parent);
                } else {
                    for (const node of nodes) {
                        if (!node.isConnected) continue;
                        if (node.matches(articleSelector)) changed.add(node);
                        else node.querySelectorAll(articleSelector).forEach(article => changed.add(article));
                    }
                }
                if (!profileMediaChanged && isProfileMediaRoute()) {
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
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'poster'] });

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
