// ==UserScript==
// @name         现实人物收藏高亮
// @namespace    bgm_staff
// @version      2.1.0
// @description  在动画条目页面橙色高亮收藏Staff。进入条目页面每日自动更新，或进入收藏的人物页面点击左上角「同步收藏的现实人物」强制更新。
// @author       Konico
// @match        https://bgm.tv/*
// @match        https://bangumi.tv/*
// @match        https://chii.in/*
// ==/UserScript==

(function () {
    'use strict';

    const isSubject = /^\/subject\/\d+(?:\/|$)/.test(location.pathname);
    const profile = location.pathname.match(/^\/user\/([^/]+)\/mono(?:\/|$)/);
    if (!isSubject && !profile) return;

    const CACHE_DURATION = 24 * 60 * 60 * 1000;
    const HIGHLIGHT = 'is-my-favorite-staff';
    const TARGETS = ':is(#infobox, .badge_actor, .crt_cast, .prsn_info, #columnInSubjectA h2.subtitle, .crew_list h6) a[href*="/person/"]:not(.avatar, .icons_cmt)';
    const HOSTS = new Set(['bgm.tv', 'bangumi.tv', 'chii.in']);
    const CSS = `
        .is-my-favorite-staff {
            background-color: #fff7e6 !important;
            color: #d46b08 !important;
            font-weight: bold;
            border-radius: 4px;
            padding: 1px 4px;
            border: 1px solid #ffd591 !important;
            box-shadow: 0 1px 2px rgba(0,0,0,0.05);
            display: inline-block !important;
            line-height: 1.2 !important;
        }
        .is-my-favorite-staff:hover {
            background-color: #ffe7ba !important;
            color: #873800 !important;
            text-decoration: none;
        }
        #my-staff-sync-btn {
            margin-left: 10px;
            cursor: pointer;
            font-size: 12px;
            font-weight: bold;
            user-select: none;
            display: inline-block;
            background-color: #fff7e6;
            color: #d46b08;
            border: 1px solid #ffd591;
            padding: 3px 8px;
            border-radius: 4px;
            box-shadow: 0 1px 2px rgba(0,0,0,0.1);
            transition: all 0.2s;
        }
        #my-staff-sync-btn:hover {
            background-color: #ffe7ba;
            color: #873800;
            border-color: #fa8c16;
            box-shadow: 0 2px 4px rgba(0,0,0,0.15);
        }
        #my-staff-sync-btn.loading {
            color: #999;
            border-color: #d9d9d9;
            background: #f5f5f5;
            cursor: wait;
            box-shadow: none;
        }
    `;

    function getUsername() {
        if (window.CHOBITS_USERNAME) return String(window.CHOBITS_USERNAME);
        const link = document.querySelector('#dock a.avatar[href*="/user/"], .idBadgerNeue a[href*="/user/"]');
        return link?.pathname.match(/^\/user\/([^/]+)\/?$/)?.[1] || (window.CHOBITS_UID ? String(window.CHOBITS_UID) : null);
    }

    function isPositiveInteger(value) {
        return Number.isSafeInteger(value) && value > 0;
    }

    function loadCache(key) {
        try {
            const cache = JSON.parse(localStorage.getItem(key));
            if (cache && isPositiveInteger(cache.updatedAt) && cache.updatedAt <= Date.now() &&
                Array.isArray(cache.ids) && cache.ids.every(isPositiveInteger)) return cache;
        } catch (error) {
            console.warn('[现实人物收藏高亮] 无法读取缓存', error);
        }
        return { ids: [], updatedAt: 0 };
    }

    async function fetchPersonIds(username) {
        const url = new URL(`https://api.bgm.tv/v0/users/${encodeURIComponent(username)}/collections/-/persons`);
        url.searchParams.set('limit', '100');
        const ids = new Set();
        let total;
        do {
            url.searchParams.set('offset', String(ids.size));
            const response = await fetch(url.href, { signal: AbortSignal.timeout?.(15000) });
            if (!response.ok) throw new Error(`API 请求失败 (HTTP ${response.status})`);

            const page = await response.json();
            if (!Number.isSafeInteger(page.total) || page.total < 0 || page.offset !== ids.size ||
                !Array.isArray(page.data) || (total !== undefined && page.total !== total)) {
                throw new Error('收藏分页数据异常');
            }
            total = page.total;
            if ((!page.data.length && ids.size < total) || ids.size + page.data.length > total) {
                throw new Error('收藏列表不完整');
            }
            for (const person of page.data) {
                if (!isPositiveInteger(person?.id) || ids.has(person.id)) throw new Error('人物 ID 缺失或重复');
                ids.add(person.id);
            }
        } while (ids.size < total);
        return [...ids];
    }

    function isFresh(cache) {
        return Date.now() - cache.updatedAt < CACHE_DURATION;
    }

    async function sync(username, key, force = false) {
        async function update() {
            if (!force) {
                const cache = loadCache(key);
                if (isFresh(cache)) return cache.ids;
            }
            const ids = await fetchPersonIds(username);
            localStorage.setItem(key, JSON.stringify({ ids, updatedAt: Date.now() }));
            return ids;
        }
        return navigator.locks ? navigator.locks.request(key, update) : update();
    }

    function initSyncButton(username, key) {
        const target = document.querySelector('#browserTools') ||
            document.querySelector('#headerProfile') || document.querySelector('#columnA');
        if (!target || document.getElementById('my-staff-sync-btn')) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'my-staff-sync-btn';
        const label = '🔄 同步收藏的现实人物';
        btn.textContent = label;
        if (target.id === 'columnA') target.prepend(btn);
        else target.append(btn);

        btn.onclick = async () => {
            if (btn.disabled || !confirm('使用 API 同步收藏的现实人物？')) return;
            btn.disabled = true;
            btn.classList.add('loading');
            btn.textContent = '⏳ 同步中...';
            try {
                const ids = await sync(username, key, true);
                btn.textContent = `✅ 完成 (${ids.length}人)`;
            } catch (error) {
                console.error('[现实人物收藏高亮] 同步失败', error);
                btn.textContent = '❌ 同步失败，缓存未更新';
            } finally {
                setTimeout(() => {
                    btn.disabled = false;
                    btn.classList.remove('loading');
                    btn.textContent = label;
                }, 3000);
            }
        };
    }

    function initSubject(username, key) {
        const cache = loadCache(key);
        let favorites;
        const originalTitles = new WeakMap();

        function highlight(link) {
            const id = link.pathname?.match(/^\/person\/(\d+)\/?$/)?.[1];
            const favorite = id && HOSTS.has(link.hostname) && favorites.has(Number(id));
            if (favorite && !link.classList.contains(HIGHLIGHT)) {
                originalTitles.set(link, link.getAttribute('title'));
                link.classList.add(HIGHLIGHT);
                link.title = '[已收藏] ' + (link.title || link.textContent.trim());
            } else if (!favorite && link.classList.contains(HIGHLIGHT)) {
                link.classList.remove(HIGHLIGHT);
                const title = originalTitles.get(link);
                if (title == null) link.removeAttribute('title');
                else link.title = title;
                originalTitles.delete(link);
            }
        }

        function refresh(ids) {
            favorites = new Set(ids);
            document.querySelectorAll(TARGETS).forEach(highlight);
        }

        refresh(cache.ids);
        window.addEventListener('storage', event => {
            if (event.key === key || event.key === null) refresh(loadCache(key).ids);
        });

        const observer = new MutationObserver(records => {
            if (!favorites.size) return;
            for (const record of records) {
                if (record.type === 'attributes') {
                    if (record.target.matches(TARGETS) || record.target.classList.contains(HIGHLIGHT)) {
                        highlight(record.target);
                    }
                    continue;
                }
                for (const node of record.addedNodes) {
                    if (node.nodeType !== Node.ELEMENT_NODE) continue;
                    if (node.matches(TARGETS)) highlight(node);
                    node.querySelectorAll(TARGETS).forEach(highlight);
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ['href'] });

        if (!isFresh(cache)) {
            sync(username, key).then(refresh).catch(error => {
                console.warn('[现实人物收藏高亮] 自动更新失败，缓存未更新', error);
            });
        }
    }

    function init() {
        const username = getUsername();
        if (!username) return;
        if (profile && profile[1] !== username && profile[1] !== String(window.CHOBITS_UID || '')) return;

        const style = document.createElement('style');
        style.textContent = CSS;
        document.head.appendChild(style);

        const key = `bgm_my_staff_ids:${username}`;
        if (isSubject) initSubject(username, key);
        else initSyncButton(username, key);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
