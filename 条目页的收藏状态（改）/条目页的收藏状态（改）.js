// ==UserScript==
// @name         条目页的收藏状态
// @version      v1.6.2
// @include     /^https?:\/\/.*\/subject\/\d+\/?$/
// @grant       
// ==/UserScript==

(function() {
    'use strict';

    // ===================== 适配核心配置 =====================
    const ADAPT_CONFIG = {
        OBSERVER_DEBOUNCE: 100
    };

    // ===================== 样式注入 =====================
    const injectStyles = () => {
        const styleText = `
            .subject_section li .rank.relate_rank {
                padding: 2px 5px 1px 5px;
                background: #b4b020;
                color: #FFF;
                box-shadow: 0 1px 2px #EEE,inset 0 1px 1px #FFF;
                border-radius: 8px;
                display: flex;
                align-items: center;
                position: absolute;
                bottom: 0;
                left: 50%;
                transform: translateX(-50%);
                font-size: 12px;
                font-weight: bold;
                white-space: nowrap;
                z-index: 1;
                pointer-events: none;
            }
            .subject_section li .rank.relate_rank_1 {
                padding: 2px 5px 1px 5px;
                background: #15d7b3;
                color: #FFF;
                box-shadow: 0 1px 2px #EEE,inset 0 1px 1px #FFF;
                border-radius: 8px;
                display: flex;
                align-items: center;
                position: absolute;
                bottom: 0;
                left: 50%;
                transform: translateX(-50%);
                font-size: 12px;
                font-weight: bold;
                white-space: nowrap;
                z-index: 1;
                pointer-events: none;
            }
            .rank small {
                margin-right: 3px;
                font-size: 10px;
                display: inline-block;
            }
            .subject_section ul li span.coverNeue,
            .subject_section ul li span.avatarNeue {
                position: relative;
                overflow: hidden;
                border: none !important;
            }
            .subject_section ul li span.coverNeue::after,
            .subject_section ul li span.avatarNeue::after {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                border: 3px solid transparent;
                border-radius: 8px;
                box-sizing: border-box;
                pointer-events: none;
                z-index: 2;
                opacity: 1 !important;
            }
            .subject_section ul li span.coverNeue.relate_wish::after,
            .subject_section ul li span.avatarNeue.relate_wish::after {
                border-color: #fd59a9;
            }
            .subject_section ul li span.coverNeue.relate_collect::after,
            .subject_section ul li span.avatarNeue.relate_collect::after {
                border-color: #3838e6;
            }
            .subject_section ul li span.coverNeue.relate_do::after,
            .subject_section ul li span.avatarNeue.relate_do::after {
                border-color: #15d748;
            }
            .subject_section ul li span.coverNeue.relate_on_hold::after,
            .subject_section ul li span.avatarNeue.relate_on_hold::after {
                border-color: #f6af45;
            }
            .subject_section ul li span.coverNeue.relate_dropped::after,
            .subject_section ul li span.avatarNeue.relate_dropped::after {
                border-color: #5a5855;
            }
            .subject_section ul li {
                position: relative;
                overflow: visible;
            }
            .subject_section ul.coversSmall.oneLine.scrollable li {
                position: relative;
                overflow: visible;
            }
            .SidePanel.png_bg {
                border: 2px solid transparent;
                border-radius: 8px;
                transition: border-color 0.3s ease;
            }
            .SidePanel.wish-border { border-color: #fd59a9; }
            .SidePanel.collect-border { border-color: #3838e6; }
            .SidePanel.do-border { border-color: #15d748; }
            .SidePanel.on_hold-border { border-color: #f6af45; }
            .SidePanel.dropped-border { border-color: #5a5855; }
            #panelInterestWrapper .interest_now,
            .SidePanel .interest_now {
                display: inline-block;
                padding: 4px 8px;
                border-radius: 8px;
                font-weight: bold;
                margin-bottom: 8px;
            }
            .interest_now.wish {
                background: #fd59a920;
                color: #fd59a9;
                border: 1px solid #fd59a9;
            }
            .interest_now.collect {
                background: #3838e620;
                color: #3838e6;
                border: 1px solid #3838e6;
            }
            .interest_now.do {
                background: #15d74820;
                color: #15d748;
                border: 1px solid #15d748;
            }
            .interest_now.on_hold {
                background: #f6af4520;
                color: #f6af45;
                border: 1px solid #f6af45;
            }
            .interest_now.dropped {
                background: #5a585520;
                color: #5a5855;
                border: 1px solid #5a5855;
            }
            #interest_rate .star-rating-control {
                display: inline-block;
                vertical-align: middle;
            }
            #interest_rate .rating-cancel {
                display: inline-block;
            }
            .tagList .btnGray {
                margin: 2px 4px;
                padding: 2px 8px;
                border-radius: 8px;
                display: inline-block;
            }
        `;
        const style = document.createElement('style');
        style.type = 'text/css';
        style.textContent = styleText;
        document.head.appendChild(style);
    };

    injectStyles();

    // ===================== 工具类 =====================
    const CookieUtils = {
        get: function(name) {
            const value = `; ${document.cookie}`;
            const parts = value.split(`; ${name}=`);
            if (parts.length === 2) return parts.pop().split(';').shift();
            return null;
        },
        set: function(name, value, days = 30) {
            const date = new Date();
            date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
            document.cookie = `${name}=${value}; expires=${date.toUTCString()}; path=/`;
        }
    };

    const StorageUtils = {
        dbName: 'Subject.Status',
        storeName: 'relateData',
        version: 1,
        db: null,
        initDB: function() {
            return new Promise((resolve, reject) => {
                if (this.db) {
                    resolve(this.db);
                    return;
                }
                const request = indexedDB.open(this.dbName, this.version);
                request.onupgradeneeded = (event) => {
                    const db = event.target.result;
                    if (!db.objectStoreNames.contains(this.storeName)) {
                        const store = db.createObjectStore(this.storeName, { keyPath: 'key' });
                        store.createIndex('expire', 'expire', { unique: false });
                    }
                };
                request.onsuccess = (event) => {
                    this.db = event.target.result;
                    resolve(this.db);
                };
                request.onerror = (event) => {
                    console.error('[收藏状态] IndexedDB初始化失败:', event.target.error);
                    reject(event.target.error);
                };
            });
        },
        get: async function(key) {
            try {
                const db = await this.initDB();
                return new Promise((resolve) => {
                    const transaction = db.transaction(this.storeName, 'readonly');
                    const store = transaction.objectStore(this.storeName);
                    const request = store.get(`bgm_relate_${key}`);
                    request.onsuccess = (event) => {
                        const item = event.target.result;
                        if (!item) { resolve(null); return; }
                        if (item.expire < Date.now()) { this.delete(key); resolve(null); return; }
                        resolve(item.data);
                    };
                    request.onerror = () => resolve(null);
                });
            } catch (e) { return null; }
        },
        set: async function(key, data, isCollect = false) {
            try {
                const db = await this.initDB();
                return new Promise((resolve) => {
                    const transaction = db.transaction(this.storeName, 'readwrite');
                    const store = transaction.objectStore(this.storeName);
                    const expireDays = isCollect ? 5/(24*60) : 0.25;
                    const item = {
                        key: `bgm_relate_${key}`,
                        data: data,
                        expire: Date.now() + (expireDays * 24 * 60 * 60 * 1000)
                    };
                    store.put(item).onsuccess = () => resolve(true);
                });
            } catch (e) { return false; }
        },
        delete: async function(key) {
            try {
                const db = await this.initDB();
                return new Promise((resolve) => {
                    const transaction = db.transaction(this.storeName, 'readwrite');
                    transaction.objectStore(this.storeName).delete(`bgm_relate_${key}`).onsuccess = () => resolve(true);
                });
            } catch (e) { return false; }
        },
        clearPageCollectCache: async function() {
            const items = document.querySelectorAll('li a[href*="/subject/"]');
            for(let link of items){
                const id = link.href.match(/\/subject\/(\d+)/)?.[1];
                if(id) await this.delete(`collect_${id}`);
            }
            console.log('[收藏状态] 已清空本地缓存，强制实时更新');
        },
        close: function() { if (this.db) { this.db.close(); this.db = null; } }
    };

    const RequestQueue = {
        queue: [],
        concurrency: 4,
        running: 0,
        timeout: 15000,
        pendingKeys: new Set(),
        getKey: function(task) {
            return `${task.type || 'request'}:${task.id || task.url}`;
        },
        add: function(task) {
            const key = this.getKey(task);
            if (this.pendingKeys.has(key)) return false;
            task._queueKey = key;
            this.pendingKeys.add(key);
            this.queue.push(task);
            this.run();
            return true;
        },
        run: function() {
            while (this.running < this.concurrency && this.queue.length > 0) {
                const task = this.queue.shift();
                this.running++;
                this.executeTask(task)
                    .then(result => { if (task.onSuccess) task.onSuccess(result); })
                    .catch(error => { if (task.onError) task.onError(error); })
                    .finally(() => {
                        this.running--;
                        if (task._queueKey) this.pendingKeys.delete(task._queueKey);
                        this.run();
                    });
            }
        },
        executeTask: function(task) {
            return new Promise((resolve, reject) => {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => {
                    controller.abort();
                    reject(new Error('Request timeout'));
                }, this.timeout);

                const parsedUrl = new URL(task.url, window.location.href);
                const isBangumiApi = parsedUrl.hostname === 'api.bgm.tv';
                const headers = {
                    'Accept': task.accept || 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                };
                if (!isBangumiApi) {
                    headers['X-Requested-With'] = 'XMLHttpRequest';
                }

                fetch(task.url, {
                    method: task.method || 'GET',
                    headers,
                    credentials: isBangumiApi ? 'omit' : 'include',
                    signal: controller.signal,
                    mode: isBangumiApi ? 'cors' : (task.mode || 'same-origin')
                })
                .then(response => {
                    clearTimeout(timeoutId);
                    if (response.status >= 200 && response.status < 300) {
                        if (task.accept && task.accept.includes('application/json')) {
                            return response.json().then(data => ({ status: response.status, responseText: JSON.stringify(data), responseJSON: data }));
                        } else {
                            return response.text().then(text => ({ status: response.status, responseText: text, responseXML: new DOMParser().parseFromString(text, 'text/html') }));
                        }
                    } else if (response.status === 404 && isBangumiApi) {
                        reject(new Error('NSFW_404'));
                    } else {
                        reject(new Error(`HTTP ${response.status}`));
                    }
                })
                .then(resolve)
                .catch(error => {
                    clearTimeout(timeoutId);
                    reject(error);
                });
            });
        },
        clear: function() {
            this.queue = [];
            this.pendingKeys.clear();
        }
    };

    // ===================== RankToggle =====================
    const RankToggle = {
        init: function() {
            if (typeof chiiLib === 'undefined' || !chiiLib.ukagaka || !chiiLib.ukagaka.addGeneralConfig) {
                console.warn('[收藏状态] chiiLib.ukagaka 配置系统不可用，无法添加排名显示开关');
                return;
            }
            chiiLib.ukagaka.addGeneralConfig({
                title: '关联条目排名显示',
                name: 'showRelateRank',
                type: 'radio',
                defaultValue: 'hide',
                getCurrentValue: function() {
                    return CookieUtils.get('show_relate_rank') || 'hide';
                },
                onChange: function(value) {
                    CookieUtils.set('show_relate_rank', value, 30);
                    RankToggle.updateDisplay(value === 'show');
                },
                options: [
                    { value: 'show', label: '显示' },
                    { value: 'hide', label: '隐藏' }
                ]
            });
            const shouldShow = (CookieUtils.get('show_relate_rank') || 'hide') === 'show';
            RankToggle.updateDisplay(shouldShow);
        },
        updateDisplay: function(show) {
            const styleId = 'relate-rank-display-style';
            let styleEl = document.getElementById(styleId);
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = styleId;
                document.head.appendChild(styleEl);
            }
            styleEl.textContent = show
                ? '.subject_section li .rank.relate_rank, .subject_section li .rank.relate_rank_1 { display: flex !important; }'
                : '.subject_section li .rank.relate_rank, .subject_section li .rank.relate_rank_1 { display: none !important; }';
        }
    };

    // ===================== CollectBoxStyle =====================
    const CollectBoxStyle = {
        updateTimer: null,
        init: function() {
            this.updateCurrentInterestStatus();
            this.observeCollectBoxChanges();
        },
        updateCurrentInterestStatus: function() {
            const interestNow = document.querySelector(
                '#panelInterestWrapper .interest_now, .SidePanel .interest_now'
            );
            if (!interestNow) return;

            const sidePanel = interestNow.closest('.SidePanel.png_bg');
            if (!sidePanel) return;

            if (this.updateTimer) clearTimeout(this.updateTimer);
            this.updateTimer = setTimeout(() => {
                const statusList = ['wish', 'collect', 'do', 'on_hold', 'dropped'];
                const text = interestNow.textContent.trim();
                let status = '';
                if (text.includes('想看') || text.includes('想玩') || text.includes('想读') || text.includes('想听')) {
                    status = 'wish';
                } else if (text.includes('在看') || text.includes('在玩') || text.includes('在读') || text.includes('在听')) {
                    status = 'do';
                } else if (text.includes('看过') || text.includes('玩过') || text.includes('读过') || text.includes('听过')) {
                    status = 'collect';
                } else if (text.includes('搁置')) {
                    status = 'on_hold';
                } else if (text.includes('抛弃')) {
                    status = 'dropped';
                }

                const currentStatus = statusList.find(cls => interestNow.classList.contains(cls)) || '';
                const borderIsCorrect = status
                    ? sidePanel.classList.contains(`${status}-border`)
                    : !statusList.some(cls => sidePanel.classList.contains(`${cls}-border`));

                if (currentStatus === status && borderIsCorrect) return;

                statusList.forEach(cls => {
                    interestNow.classList.remove(cls);
                    sidePanel.classList.remove(`${cls}-border`);
                });

                if (status) {
                    interestNow.classList.add(status);
                    sidePanel.classList.add(`${status}-border`);
                }
            }, 10);
        },
        observeCollectBoxChanges: function() {
            const collectBox = document.querySelector('#panelInterestWrapper .interest_now, .SidePanel .interest_now');
            if (!collectBox) return;
            
            const observer = new MutationObserver((mutations) => {
                const isInterestChange = mutations.some(mutation => {
                    return mutation.target.classList.contains('interest_now') || 
                           (mutation.addedNodes.length && Array.from(mutation.addedNodes).some(node => node.classList?.contains('interest_now')));
                });
                if (isInterestChange) {
                    this.updateCurrentInterestStatus();
                }
            });
            
            observer.observe(collectBox, {
                childList: true,
                attributes: true,
                attributeFilter: ['class']
            });
            
            window.addEventListener('beforeunload', () => observer.disconnect());
        }
    };

    const isEffectiveRank = (rank) => { if (rank === null || rank === undefined || rank === '--') return false; return !isNaN(parseInt(rank)); };
    const createElement = (type, className, textContent) => { const e = document.createElement(type); if (className) e.className = className; if (textContent) e.textContent = textContent; return e; };
    const displayCollect = (interest, item) => {
        if (!item || !interest) return;
        const { cover } = item;
        ['relate_wish', 'relate_collect', 'relate_do', 'relate_on_hold', 'relate_dropped'].forEach(cls => cover.classList.remove(cls));
        cover.classList.add(`relate_${interest}`);
    };
    const displayRank = (rank, item) => {
        if (!item || !isEffectiveRank(rank)) {
            if (item && item.li) { const r = item.li.querySelector('.rank'); if (r) r.remove(); }
            return;
        }
        const rankNum = parseInt(rank);
        const { li } = item;
        if (li) {
            const existing = li.querySelector('.rank');
            if (existing) existing.remove();
            const rankClass = rankNum <= 1500 ? 'rank relate_rank_1' : 'rank relate_rank';
            const rankSpan = createElement('span', rankClass);
            rankSpan.innerHTML = `<span><small>Rank</small>${rankNum}</span>`;
            li.appendChild(rankSpan);
        }
    };

    // ===================== 条目处理 =====================
    const processSingleItem = (li) => {
        if (!li) return;
        const link = li.querySelector('a[href*="/subject/"]');
        const cover = li.querySelector('span.coverNeue, span.avatarNeue');
        if (!link || !cover) return;
        const idMatch = link.href.match(/\/subject\/(\d+)/);
        if (!idMatch) return;
        const id = idMatch[1];
        const item = { id, li, link, cover };

        StorageUtils.get(`collect_${id}`).then(cachedStatus => {
            if (cachedStatus === '__none__') return;
            if (cachedStatus) {
                displayCollect(cachedStatus, item);
                return;
            }
            RequestQueue.add({
                id, type: 'collect',
                url: link.href.replace('/subject/', '/update/'),
                onSuccess: (response) => {
                    const html = response.responseText;
                    const statusMatch = html.match(/"GenInterestBox\('(\S+?)'"/);
                    let collectStatus = statusMatch ? statusMatch[1] : null;
                    if (collectStatus === 'onhold') collectStatus = 'on_hold';
                    if (!collectStatus && response.responseXML) {
                        const form = response.responseXML.querySelector('#collectBoxForm');
                        if (form) {
                            const checked = form.querySelector('input[name="interest"]:checked');
                            if (checked) {
                                const map = { '1':'wish', '2':'collect', '3':'do', '4':'on_hold', '5':'dropped' };
                                collectStatus = map[checked.value] || null;
                            }
                        }
                    }
                    if (collectStatus) {
                        displayCollect(collectStatus, item);
                        StorageUtils.set(`collect_${id}`, collectStatus, true);
                    } else {
                        StorageUtils.set(`collect_${id}`, '__none__', true);
                    }
                },
                onError: () => {
                    RequestQueue.add({
                        id, type: 'collect_scrape',
                        url: link.href,
                        onSuccess: (response) => {
                            if (!response.responseXML) return;
                            const form = response.responseXML.querySelector('#collectBoxForm');
                            if (form) {
                                const checked = form.querySelector('input[name="interest"]:checked');
                                if (checked) {
                                    const map = { '1':'wish', '2':'collect', '3':'do', '4':'on_hold', '5':'dropped' };
                                    const status = map[checked.value] || null;
                                    if (status) {
                                        displayCollect(status, item);
                                        StorageUtils.set(`collect_${id}`, status, true);
                                    }
                                } else {
                                    StorageUtils.set(`collect_${id}`, '__none__', true);
                                }
                            }
                        }
                    });
                }
            });
        });

        StorageUtils.get(`rank_${id}`).then(cachedRank => {
            if (cachedRank === '__none__') return;
            if (cachedRank) {
                displayRank(cachedRank, item);
                return;
            }
            RequestQueue.add({
                id, type: 'rank',
                url: `https://api.bgm.tv/v0/subjects/${id}`,
                accept: 'application/json',
                mode: 'cors',
                onSuccess: (response) => {
                    try {
                        const data = response.responseJSON || JSON.parse(response.responseText);
                        if (data && data.rating && typeof data.rating.rank === 'number') {
                            const rankNum = data.rating.rank;
                            if (isEffectiveRank(rankNum)) {
                                StorageUtils.set(`rank_${id}`, rankNum);
                                displayRank(rankNum, item);
                                return;
                            }
                        }
                        StorageUtils.set(`rank_${id}`, '__none__');
                    } catch (e) {}
                },
                onError: () => {
                    RequestQueue.add({
                        id, type: 'rank_scrape',
                        url: link.href,
                        onSuccess: (response) => {
                            if (!response.responseXML) return;
                            const scoreEl = response.responseXML.querySelector('.global_score');
                            if (scoreEl) {
                                const rankText = scoreEl.querySelector('small.alarm')?.textContent || '';
                                const rankMatch = rankText.match(/\#(\d+)/);
                                if (rankMatch && rankMatch[1]) {
                                    const rankNum = parseInt(rankMatch[1]);
                                    if (isEffectiveRank(rankNum)) {
                                        StorageUtils.set(`rank_${id}`, rankNum);
                                        displayRank(rankNum, item);
                                    }
                                }
                            }
                        }
                    });
                }
            });
        });
    };

    const listenCollectAction = () => {
        const collectForm = document.querySelector('#collectBoxForm');
        if(!collectForm) return;
        collectForm.addEventListener('submit', () => {
            setTimeout(async () => {
                await StorageUtils.clearPageCollectCache();
                refreshAllItems();
            }, 1000);
        });
    };

    const refreshAllItems = () => {
        const items = document.querySelectorAll('li a[href*="/subject/"]');
        items.forEach(link => {
            const li = link.closest('li');
            if(li) processSingleItem(li);
        });
    };

    const debounce = (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    };

    // ===================== 全局DOM监听 =====================
    const initGlobalObserver = () => {
        console.log('[收藏状态] 👁️ 启动全局DOM变动监听');
        const debouncedProcess = debounce((mutations) => {
            for (const mutation of mutations) {
                for (const node of mutation.addedNodes) {
                    if (node.nodeType !== Node.ELEMENT_NODE) continue;
                    if (node.tagName === 'LI' && node.querySelector('a[href*="/subject/"]')) {
                        processSingleItem(node);
                        continue;
                    }
                    const items = node.querySelectorAll?.('li a[href*="/subject/"]');
                    if (items && items.length > 0) {
                        items.forEach(link => {
                            const li = link.closest('li');
                            if (li) processSingleItem(li);
                        });
                    }
                }
            }
        }, ADAPT_CONFIG.OBSERVER_DEBOUNCE);

        const globalObserver = new MutationObserver(debouncedProcess);
        globalObserver.observe(document.body, {
            childList: true,
            subtree: true
        });
        window.addEventListener('beforeunload', () => globalObserver.disconnect());
        return globalObserver;
    };

    // ===================== 全局信号兼容监听 =====================
    const initSignalListener = () => {
        window.addEventListener('RELATED_SERIES_LOADED', (e) => {
            console.log('[收藏状态] 📶 收到关联系列加载信号（额外兼容触发）', e.detail);
            setTimeout(() => {
                refreshAllItems();
            }, 200);
        });
        console.log('[收藏状态] 📶 额外信号兼容监听已启用');
    };

    // 初始化
    const init = async () => {
        try {
            console.log('[收藏状态] 🚀 初始化（已移除旧关联系列专属兼容）');
            await StorageUtils.initDB();
            RankToggle.init();
            CollectBoxStyle.init();
            listenCollectAction();

            const existingItems = document.querySelectorAll('li a[href*="/subject/"]');
            console.log(`[收藏状态] 📊 页面初始条目数: ${existingItems.length}`);
            existingItems.forEach(link => {
                const li = link.closest('li');
                if (li) processSingleItem(li);
            });

            initGlobalObserver();
            initSignalListener();


            if (typeof GM_registerMenuCommand !== 'undefined') {
                GM_registerMenuCommand('【收藏状态】显示关联条目排名', () => {
                    CookieUtils.set('show_relate_rank', 'show', 30);
                    RankToggle.updateDisplay(true);
                });
                GM_registerMenuCommand('【收藏状态】隐藏关联条目排名', () => {
                    CookieUtils.set('show_relate_rank', 'hide', 30);
                    RankToggle.updateDisplay(false);
                });
                GM_registerMenuCommand('【收藏状态】强制刷新收藏状态（实时更新）', async () => {
                    await StorageUtils.clearPageCollectCache();
                    refreshAllItems();
                });
            }

            window.addEventListener('beforeunload', () => {
                StorageUtils.close();
                RequestQueue.clear();
            });

        } catch (e) {
            console.error('[收藏状态] 初始化失败:', e);
        }
    };

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        init();
    } else {
        document.addEventListener('DOMContentLoaded', init);
    }

})();