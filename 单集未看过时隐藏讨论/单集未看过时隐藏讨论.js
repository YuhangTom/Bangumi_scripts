// ==UserScript==
// @name         单集未看过时隐藏讨论
// @version      1.1.1
// @description  单集未看过时隐藏讨论以防剧透，可手动切换；按连续点格子进度判断。
// @author       Konico
// @match        https://bgm.tv/ep/*
// @match        https://bangumi.tv/ep/*
// @match        https://chii.in/ep/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const epId = location.pathname.match(/^\/ep\/(\d+)\/?$/)?.[1];
    if (!epId) return;

    const API = 'https://api.bgm.tv/v0';
    const NOTICE_ID = 'ep-discussion-status-notice';
    const STYLE_ID = 'spoiler-protection-style';
    const VISIBLE_CLASS = 'bgm-spoiler-discussion-visible';
    const DISCUSSION = '#comment_list, .commentList, #columnEpA .ep_list, div[id^="post_"]';
    const TIMEOUT_MS = 6000;
    const DEBUG = false;
    const log = (...args) => { if (DEBUG) console.debug('[单集未看过时隐藏讨论]', ...args); };

    function installStyle() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            html:not(.${VISIBLE_CLASS}) :is(${DISCUSSION}) {
                display: none !important;
            }
            #${NOTICE_ID} {
                display: block; box-sizing: border-box; width: 100%;
                padding: 15px; margin: 15px 0; text-align: center;
                font: inherit; font-size: 14px; border: 1px solid #dee2e6;
                border-radius: 5px; background: #e9ecef; color: #495057;
            }
            #${NOTICE_ID}[data-state="hidden"], #${NOTICE_ID}[data-state="error"] {
                background: #fff3cd; border-color: #ffc107; color: #856404; cursor: pointer;
            }
            #${NOTICE_ID}[data-state="shown"] {
                background: #d4edda; border-color: #28a745; color: #155724; cursor: pointer;
            }
            #${NOTICE_ID}[data-state="hidden"]:hover, #${NOTICE_ID}[data-state="error"]:hover { background: #ffe69c; }
            #${NOTICE_ID}[data-state="shown"]:hover { background: #c3e6cb; }
            #${NOTICE_ID} small { display: block; font-size: 12px; opacity: .85; }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function setDiscussionVisibility(show) {
        document.documentElement.classList.toggle(VISIBLE_CLASS, show);
    }

    function getUsername() {
        const selectors = ['#dock a.avatar[href*="/user/"]', '.idBadgerNeue a[href*="/user/"]', '#dock a[href*="/user/"]'];
        for (const selector of selectors) {
            const link = document.querySelector(selector);
            if (!link) continue;
            const match = new URL(link.href, location.href).pathname.match(/^\/user\/([^/]+)\/?$/);
            if (match) return match[1];
        }
        return null;
    }

    function getSubjectHint() {
        const links = document.querySelectorAll('#headerSubject .nameSingle a, #headerSubject h1 a, h1.nameSingle a');
        for (const link of links) {
            const match = new URL(link.href, location.href).pathname.match(/^\/subject\/(\d+)\/?$/);
            if (match) return Number(match[1]);
        }
        return null;
    }

    function placeNotice(notice) {
        const editor = document.querySelector('#comment_box form, .CommentEditor, textarea[name="content"]');
        const list = document.querySelector('#comment_list, .commentList');
        let anchor = editor?.closest('form') || editor || list;
        if (anchor) {
            let outer = null;
            for (let el = anchor; el && el !== document.body; el = el.parentElement) {
                if (el.matches(DISCUSSION)) outer = el;
            }
            if (outer) outer.before(notice);
            else if (editor) anchor.after(notice);
            else anchor.before(notice);
            return;
        }
        (document.querySelector('#comment_box, #columnEpA') || document.body).prepend(notice);
    }

    function makeNotice() {
        const notice = document.createElement('button');
        notice.type = 'button';
        notice.id = NOTICE_ID;
        notice.innerHTML = '⌛ 少女祈祷中...<small>正在验证观看进度...</small>';
        notice.disabled = true;
        notice.dataset.state = 'loading';
        placeNotice(notice);
        return notice;
    }

    function enableToggle(notice, state = 'hidden') {
        let showing = false;
        const messages = {
            hidden: '⚠️ 该单集尚未标记为看过',
            special: '⚠️ 该单集非正篇无法判断',
            error: '⚠️ 暂时无法验证观看进度',
        };
        const render = () => {
            notice.dataset.state = showing ? 'shown' : state === 'error' ? 'error' : 'hidden';
            notice.setAttribute('aria-pressed', String(showing));
            notice.innerHTML = showing
                ? '✅ 讨论已显示<small>（点击此处重新隐藏）</small>'
                : `${messages[state]}，讨论已隐藏<small>（点击此处显示讨论）</small>`;
        };
        notice.disabled = false;
        render();
        notice.addEventListener('click', () => {
            showing = !showing;
            setDiscussionVisibility(showing);
            render();
        });
    }

    async function getJSON(path, signal, allow404 = false) {
        const start = performance.now();
        try {
            const response = await fetch(`${API}${path}`, { signal });
            if (allow404 && response.status === 404) return null;
            if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
            return await response.json();
        } finally {
            log(path, `${Math.round(performance.now() - start)} ms`);
        }
    }

    async function getWatchedCount(username, subjectId, signal) {
        const data = await getJSON(`/users/${username}/collections/${subjectId}`, signal, true);
        if (data === null) return null;
        const count = data.ep_status;
        if (!Number.isInteger(count) || count < 0) {
            throw new Error('无效观看进度');
        }
        return count;
    }

    async function main() {
        const start = performance.now();
        const username = getUsername();
        if (!username) {
            if (document.querySelector('#dock a[href*="/login"], a[href="/login"], a[href^="/login?"], a[href="/signup"]')) {
                setDiscussionVisibility(true);
            } else {
                enableToggle(makeNotice(), 'error');
            }
            return;
        }

        const notice = makeNotice();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
        try {
            const hint = getSubjectHint();
            const epPromise = getJSON(`/episodes/${epId}`, controller.signal);
            const hintedProgress = hint === null ? null : getWatchedCount(username, hint, controller.signal)
                .then(value => ({ value }), error => ({ error }));

            const ep = await epPromise;
            if (Number.isInteger(ep.type) && ep.type > 0) {
                enableToggle(notice, 'special');
                return;
            }
            const subjectId = ep.subject_id;
            const episode = ep.ep;
            if (ep.type !== 0 || !Number.isInteger(subjectId) || subjectId <= 0 ||
                !Number.isInteger(episode) || episode < 1) {
                throw new Error('无效单集信息');
            }

            let watched;
            if (hintedProgress && hint === subjectId) {
                const result = await hintedProgress;
                if ('error' in result) throw result.error;
                watched = result.value;
            } else {
                watched = await getWatchedCount(username, subjectId, controller.signal);
            }
            log({ episode, watched, parallel: hint === subjectId, totalMs: Math.round(performance.now() - start) });
            if (watched === null) {
                enableToggle(notice, 'error');
            } else if (episode <= watched) {
                notice.remove();
                setDiscussionVisibility(true);
            } else {
                enableToggle(notice);
            }
        } catch (error) {
            console.warn('[单集未看过时隐藏讨论] 无法验证进度，保持隐藏：', error);
            enableToggle(notice, 'error');
        } finally {
            clearTimeout(timer);
            controller.abort();
        }
    }

    if (document.documentElement) installStyle();
    else {
        const observer = new MutationObserver(() => {
            if (document.documentElement) {
                observer.disconnect();
                installStyle();
            }
        });
        observer.observe(document, { childList: true });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', main, { once: true });
    } else {
        main();
    }
})();
