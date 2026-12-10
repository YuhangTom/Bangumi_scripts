(() => {
    'use strict';
    if (!['bgm.tv', 'bangumi.tv', 'chii.in'].includes(location.hostname) || location.pathname !== '/') return;
    const instance = 'bgmDateSortGroupV310';
    if (document.documentElement.dataset[instance]) return;
    document.documentElement.dataset[instance] = '1';

    const DEBUG = false;
    const DAY = 86400000;
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    const titleStyle = 'clear:both;box-sizing:border-box;padding:2px 4px;font-weight:bold;background:rgba(128,128,128,0.2);border-radius:8px;margin:0 0 4px 0;text-align:center;border:none;outline:none;line-height:1.2;';
    const aggregateLabels = {1:'一天前',2:'两天前',3:'三天前',4:'四天前',5:'五天前',6:'六天前',7:'一周前',14:'两周前',21:'三周前',30:'一个月前',60:'两个月前',90:'三个月前'};
    const scrollOptions = [['off','关闭'],['today','置底今天'],['tomorrow','置底明天'],['dayAfterTomorrow','置底后天'],['topYesterday','置顶昨天'],['topToday','置顶今天'],['topTomorrow','置顶明天'],['topDayAfterTomorrow','置顶后天'],['afterThreeMonths','置顶未聚合']];
    const scope = '#prgManagerMain, #cloumnSubjectInfo, #listWrapper';
    const boxSelector = '#cloumnSubjectInfo > .infoWrapper_tv';
    const panelSelector = '[id^="subjectPanel_"]';
    const markerSelector = '[data-bgm-date-sort-marker]';
    const memory = new Map();
    const dateCache = new Map();
    const formatterCache = new Map();
    const stableOrder = new WeakMap();
    let nextOrder = 0;
    let timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    let fixedOffset = -new Date().getTimezoneOffset();
    let timezoneStarted = false, timezoneReady = false, hasScrolled = false;
    let observer, layoutTimer = null;
    let watchedTips = new Set();
    const debug = (...args) => { if (DEBUG) console.debug('[日期排序分组]', ...args); };

    function readCookie(key, fallback = '') {
        if (memory.has(key)) return memory.get(key);
        try {
            const entry = document.cookie.split(';').map(s => s.trim()).find(s => s.startsWith(key + '='));
            if (entry) return decodeURIComponent(entry.slice(key.length + 1));
        } catch (_) {}
        return fallback;
    }

    function writeCookie(key, value) {
        memory.set(key, String(value));
        try {
            document.cookie = `${key}=${encodeURIComponent(value)}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
        } catch (_) {}
    }

    function validValue(key, fallback, options) {
        const value = readCookie(key, fallback);
        return options.includes(value) ? value : fallback;
    }

    const settings = [
        {title:'启用日期分组', name:'dateGroupEnabled', key:'date_group_enabled', defaultValue:'on', options:[['on','开启'],['off','关闭']]},
        {title:'启用列表模式排序', name:'listSortEnabled', key:'list_sort_enabled', defaultValue:'on', options:[['on','开启'],['off','关闭']]},
        {title:'排序方向', name:'sortOrder', key:'sort_order', defaultValue:'asc', options:[['asc','日期升序'],['desc','日期降序']]},
        {title:'日期聚合（早于…）', name:'aggregateDays', key:'aggregate_days', defaultValue:'30', options:Object.entries(aggregateLabels)},
        {title:'自动定位到日期', name:'scrollTarget', key:'scroll_target', defaultValue:'off', options:scrollOptions}
    ];
    const config = Object.fromEntries(settings.map(s => [s.name, validValue(s.key, s.defaultValue, s.options.map(o => o[0]))]));

    function registerConfig(attempt = 0) {
        try {
            const lib = typeof chiiLib !== 'undefined' ? chiiLib : null;
            if (typeof lib?.ukagaka?.addPanelTab === 'function') {
                lib.ukagaka.addPanelTab({tab:'date_sort_group', label:'日期排序分组', type:'options', config:settings.map(s => ({
                    title:s.title, name:s.name, type:'radio', defaultValue:s.defaultValue,
                    getCurrentValue:() => config[s.name],
                    onChange(value) {
                        value = String(value);
                        if (!s.options.some(o => o[0] === value)) return;
                        config[s.name] = value;
                        writeCookie(s.key, value);
                        scheduleLayout();
                    },
                    options:s.options.map(([value,label]) => ({value,label}))
                }))});
                debug('配置面板已注册');
                return;
            }
        } catch (e) { debug('配置面板暂不可用', e); }
        if (attempt < 50) setTimeout(() => registerConfig(attempt + 1), 200);
    }

    function validZone(zone) {
        if (!zone) return false;
        try { new Intl.DateTimeFormat('en-US', {timeZone:zone}); return true; }
        catch (_) { return false; }
    }

    function zoneFromOption(option) {
        for (const zone of [option.value, option.dataset.timezone, option.dataset.timeZone, option.dataset.tz]) {
            if (validZone(zone)) return zone;
        }
        const mappings = [
            [/Hawaii/i,'Pacific/Honolulu'],[/Alaska/i,'America/Anchorage'],[/Pacific Time\s*\(US\s*&\s*Canada\)/i,'America/Los_Angeles'],
            [/Arizona/i,'America/Phoenix'],[/Mountain Time\s*\(US\s*&\s*Canada\)/i,'America/Denver'],[/Central Time\s*\(US\s*&\s*Canada\)/i,'America/Chicago'],
            [/Eastern Time\s*\(US\s*&\s*Canada\)/i,'America/New_York'],[/Atlantic Time\s*\(Canada\)/i,'America/Halifax'],[/Newfoundland/i,'America/St_Johns'],
            [/London|Edinburgh|Dublin|Lisbon|Western Europe Time/i,'Europe/London'],[/Brussels|Copenhagen|Madrid|Paris/i,'Europe/Paris'],
            [/Amsterdam|Berlin|Bern|Rome|Stockholm|Vienna/i,'Europe/Berlin'],[/Athens|Bucharest|Helsinki|Kyiv|Riga|Sofia|Tallinn|Vilnius/i,'Europe/Helsinki'],
            [/Adelaide/i,'Australia/Adelaide'],[/Canberra|Melbourne|Sydney/i,'Australia/Sydney'],[/Hobart/i,'Australia/Hobart'],[/Auckland|Wellington/i,'Pacific/Auckland']
        ];
        return mappings.find(([pattern,zone]) => pattern.test(option.textContent || '') && validZone(zone))?.[1] || null;
    }

    async function initTimezone() {
        if (timezoneStarted) return;
        timezoneStarted = true;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
            const response = await fetch('/settings', {method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal});
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
            const select = Array.from(doc.querySelectorAll('select')).find(s => Array.from(s.options).some(o => /\(\s*GMT(?:\s*[+-]\s*\d{1,2}(?::\d{2})?)?\s*\)/i.test(o.textContent || '')));
            const option = select?.querySelector('option[selected]') || select?.selectedOptions[0];
            if (!option) throw new Error('Timezone select not found');
            const label = option.textContent || '';
            const match = label.match(/GMT\s*([+-])\s*(\d{1,2})(?::(\d{2}))?/i);
            const offset = match ? (match[1] === '-' ? -1 : 1) * (+match[2] * 60 + +(match[3] || 0)) : /\(\s*GMT\s*\)/i.test(label) ? 0 : null;
            const zone = zoneFromOption(option);
            if (!zone && offset === null) throw new Error('Unrecognized timezone');
            timeZone = zone;
            if (offset !== null) fixedOffset = offset;
            dateCache.clear();
            debug('账号时区', timeZone || fixedOffset);
        } catch (e) {
            debug('账号时区无法读取，使用浏览器时区', e.name);
        } finally {
            clearTimeout(timer);
            timezoneReady = true;
            scheduleLayout();
        }
    }

    function dateParts(date, zone = timeZone) {
        if (!zone) {
            const shifted = new Date(date.getTime() + fixedOffset * 60000);
            return {year:shifted.getUTCFullYear(), month:shifted.getUTCMonth(), day:shifted.getUTCDate(), hour:shifted.getUTCHours(), minute:shifted.getUTCMinutes(), second:shifted.getUTCSeconds(), weekday:shifted.getUTCDay()};
        }
        if (!formatterCache.has(zone)) formatterCache.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
        const p = {};
        for (const part of formatterCache.get(zone).formatToParts(date)) if (part.type !== 'literal') p[part.type] = Number(part.value);
        p.month--;
        p.weekday = new Date(Date.UTC(p.year,p.month,p.day)).getUTCDay();
        return p;
    }

    function offsetAt(date) {
        const p = dateParts(date);
        return Math.round((Date.UTC(p.year,p.month,p.day,p.hour,p.minute,p.second) - date.getTime()) / 60000);
    }

    function wallDate(year,month,day,hour=0,minute=0,second=0) {
        const wall = Date.UTC(year,month,day,hour,minute,second);
        if (!timeZone) return new Date(wall - fixedOffset * 60000);
        let result = new Date(wall), offset = offsetAt(result);
        for (let i=0;i<3;i++) {
            result = new Date(wall - offset * 60000);
            const next = offsetAt(result);
            if (next === offset) break;
            offset = next;
        }
        return result;
    }

    function parseDate(text) {
        text = text.trim();
        if (dateCache.has(text)) return dateCache.get(text);
        const m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
        const date = m ? wallDate(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0)) : new Date(text);
        if (dateCache.size >= 1024) dateCache.clear();
        dateCache.set(text,date);
        return date;
    }

    function dayStart(now, delta=0) {
        const p = dateParts(now);
        return wallDate(p.year,p.month,p.day+delta);
    }

    function getEpisodeDate(ep) {
        const rel = ep.getAttribute('rel');
        if (!rel) return null;
        let wrapper;
        try { wrapper = document.querySelector(rel); } catch (_) { return null; }
        const tip = wrapper?.querySelector('span.tip');
        if (!tip) return null;
        const text = Array.from(tip.childNodes).filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).find(t => t.includes('首播'));
        if (!text) return null;
        const date = parseDate(text.replace('首播:', '').replace('首播：','').trim());
        return Number.isFinite(date.getTime()) ? date : null;
    }

    function orderOf(node) {
        if (!stableOrder.has(node)) stableOrder.set(node,nextOrder++);
        return stableOrder.get(node);
    }

    function collectDates(panels) {
        const byId = new Map(), byPanel = new Map();
        watchedTips = new Set();
        for (const panel of panels) {
            const id = panel.querySelector('.header .headerInner h3 a')?.dataset.subjectId;
            const eps = panel.querySelectorAll('.prg_list .load-epinfo');
            let target = null, date;
            for (const ep of eps) {
                const rel = ep.getAttribute('rel');
                if (rel?.startsWith('#')) watchedTips.add(rel.slice(1));
                if (ep.matches('.epBtnToday,.epBtnAir,.epBtnQueue')) { target = ep; break; }
                if (!target && ep.classList.contains('epBtnNA')) target = ep;
            }
            if (!eps.length) date = parseDate('8888-01-01');
            else if (target) date = getEpisodeDate(target) || parseDate('1000-01-01');
            else date = parseDate('9999-01-01');
            if (id) byId.set(id,date);
            byPanel.set(panel,date);
            orderOf(panel);
        }
        return {byId,byPanel};
    }

    function groupLabel(date, now, nowParts) {
        const p = dateParts(date);
        if (p.year === 8888) return '暂无剧集';
        if (p.year === 9999) return '已看完';
        if (p.year === 1000 || date.getTime() < now.getTime() - Number(config.aggregateDays)*DAY) return aggregateLabels[config.aggregateDays];
        const base = `${p.year}-${String(p.month+1).padStart(2,'0')}-${String(p.day).padStart(2,'0')} 周${weekdays[p.weekday]}`;
        const delta = Math.round((Date.UTC(p.year,p.month,p.day)-Date.UTC(nowParts.year,nowParts.month,nowParts.day))/DAY);
        return base + ({0:'「今天」',1:'「明天」',2:'「后天」'}[delta] || '');
    }

    function markerPool(box) {
        const nodes = Array.from(box.children).filter(n => n.matches(markerSelector));
        let index=0;
        return function marker(kind, panelClass, label='', groupIndex=0, single=false) {
            const node = nodes[index++] || document.createElement('div');
            if (node.dataset.bgmDateSortMarker !== kind) node.dataset.bgmDateSortMarker = kind;
            const cls = kind === 'title' ? (single ? 'sortGroupTitle' : `${panelClass} sortGroupTitle`) : `${panelClass} placeholder`;
            if (node.className !== cls) node.className = cls;
            if (node.textContent !== label) node.textContent = label;
            if (kind === 'title') {
                if (node.dataset.groupIndex !== String(groupIndex)) node.dataset.groupIndex = groupIndex;
            } else if ('groupIndex' in node.dataset) delete node.dataset.groupIndex;
            const style = kind === 'title' ? (single ? 'width:100%;' : '') + titleStyle : 'visibility:hidden;pointer-events:none;';
            if (node.dataset.bgmDateSortStyle !== style) {
                node.style.cssText = style;
                node.dataset.bgmDateSortStyle = style;
            }
            return node;
        };
    }

    function applyOrder(box, desired, managed) {
        const wanted = new Set(desired);
        for (const node of Array.from(box.children)) if (managed(node) && !wanted.has(node) && node.matches(markerSelector)) node.remove();
        let cursor = box.firstElementChild;
        for (const node of desired) {
            while (cursor && !managed(cursor)) cursor = cursor.nextElementSibling;
            if (cursor === node) cursor = cursor.nextElementSibling;
            else box.insertBefore(node,cursor);
        }
    }

    function autoScroll(box, asc, display, now) {
        if (hasScrolled || !timezoneReady || config.scrollTarget === 'off') return;
        const target = config.scrollTarget;
        const top = target.startsWith('top');
        let index = -1;
        if (target === 'afterThreeMonths') {
            const i = asc.findIndex(g => g.label === aggregateLabels[config.aggregateDays]);
            if (i < 0 || i+1 >= asc.length) return;
            index=i+1;
        } else {
            const key = (top ? target.slice(3) : target).toLowerCase();
            const threshold = dayStart(now,({tomorrow:1,yesterday:-1,dayaftertomorrow:2})[key] || 0);
            index=asc.findIndex(g => dateParts(g.date).year < 8888 && g.date >= threshold);
        }
        const displayIndex = index < 0 ? display.length-1 : config.sortOrder === 'asc' ? index : asc.length-1-index;
        const el = box.querySelector(`${markerSelector}[data-group-index="${displayIndex}"]`);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const nav = readCookie('chii_nav_mode') === 'fixed' ? document.getElementById('headerNeue2')?.getBoundingClientRect().height || 0 : 0;
        const y = window.scrollY + ((top || target === 'afterThreeMonths') ? rect.top-10-nav : rect.bottom-window.innerHeight+10);
        window.scrollTo({top:y,behavior:'instant'});
        hasScrolled=true;
    }

    const media = window.matchMedia('(max-width: 640px)');
    function doLayout() {
        const box = document.querySelector(boxSelector);
        const manager = document.querySelector('#prgManagerMain');
        if (!box) return;
        const panels = Array.from(box.querySelectorAll(panelSelector));
        const list = document.querySelector('#listWrapper ul#prgSubjectList');
        const items = list ? Array.from(list.children).filter(n => n.matches('li')) : [];
        if (!panels.length && !items.length) return;
        if (!timezoneStarted) initTimezone();
        const {byId,byPanel} = collectDates(panels);
        const now = new Date(), nowParts = dateParts(now);
        const listMode = manager && !manager.classList.contains('tinyModeWrapper');
        const managed = n => n.matches(panelSelector) || n.matches(markerSelector);
        const ascSort = (a,b) => byPanel.get(a)-byPanel.get(b) || orderOf(a)-orderOf(b);
        if (listMode) {
            for (const n of box.querySelectorAll(markerSelector)) n.remove();
        } else if (panels.length) {
            const sorted = panels.slice().sort(ascSort);
            const desc = config.sortOrder === 'desc';
            let desired = [];
            if (config.dateGroupEnabled === 'on') {
                const groups = [];
                for (const panel of sorted) {
                    const date = byPanel.get(panel), label = groupLabel(date,now,nowParts);
                    if (groups.at(-1)?.label !== label) groups.push({label,date,panels:[]});
                    groups.at(-1).panels.push(panel);
                }
                const display = desc ? groups.slice().reverse().map(g => ({...g,panels:g.panels.slice().reverse()})) : groups;
                const marker = markerPool(box), single = media.matches;
                const panelClass = panels[0].className;
                display.forEach((g,i) => {
                    desired.push(marker('title',panelClass,g.label,i,single));
                    if (!single) desired.push(marker('placeholder',panelClass));
                    desired.push(...g.panels);
                    if (!single && g.panels.length%2) desired.push(marker('placeholder',panelClass));
                });
                applyOrder(box,desired,managed);
                autoScroll(box,groups,display,now);
            } else {
                desired = desc ? sorted.reverse() : sorted;
                applyOrder(box,desired,managed);
            }
            Array.from(box.querySelectorAll(panelSelector)).forEach((panel,i) => {
                const odd = i%2===0;
                panel.classList.toggle('odd',odd);
                panel.classList.toggle('even',!odd);
            });
        }
        if (config.listSortEnabled === 'on' && list && items.length && panels.length) {
            const missing = parseDate('9999-01-01');
            const dates = new Map(items.map(li => [li,byId.get(li.querySelector('.title.textTip')?.dataset.subjectId) || missing]));
            items.forEach(orderOf);
            const direction = config.sortOrder === 'desc' ? -1 : 1;
            items.sort((a,b) => direction*(dates.get(a)-dates.get(b) || orderOf(a)-orderOf(b)));
            applyOrder(list,items,n => n.matches('li'));
        }
        debug('布局完成',panels.length,items.length);
    }

    function tipRelated(node) {
        const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
        if (!el) return false;
        for (let p=el;p && p!==document.body;p=p.parentElement) if (p.id && watchedTips.has(p.id)) return true;
        return false;
    }

    function relevantNode(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return false;
        if (node.matches(`${scope},${panelSelector},.load-epinfo, #prgSubjectList`) || node.querySelector(`${scope},${panelSelector},.load-epinfo, #prgSubjectList`)) return true;
        if (tipRelated(node)) return true;
        if (watchedTips.size) for (const child of node.querySelectorAll('[id]')) if (watchedTips.has(child.id)) return true;
        return false;
    }

    const status = /(?:^|\s)(epBtnToday|epBtnAir|epBtnQueue|epBtnNA|epBtnWatched|epBtnDrop)(?=\s|$)/g;
    const statusKey = text => (String(text || '').match(status) || []).map(s => s.trim()).sort().join(' ');
    function relevantMutation(m) {
        const el = m.target.nodeType === Node.ELEMENT_NODE ? m.target : m.target.parentElement;
        if (!el) return false;
        if (m.type === 'attributes') {
            if (m.attributeName === 'class') {
                if (el.id === 'prgManagerMain') return el.classList.contains('tinyModeWrapper') !== /(?:^|\s)tinyModeWrapper(?:\s|$)/.test(m.oldValue || '');
                if (el.closest(scope) && (el.matches('.load-epinfo') || /(?:^|\s)load-epinfo(?:\s|$)/.test(m.oldValue || ''))) return statusKey(el.className) !== statusKey(m.oldValue) || el.matches('.load-epinfo') !== /(?:^|\s)load-epinfo(?:\s|$)/.test(m.oldValue || '');
                return false;
            }
            return !!el.closest(scope) && (el.matches('.load-epinfo') || m.attributeName === 'data-subject-id');
        }
        if (m.type === 'characterData') return tipRelated(el);
        if (el.closest(scope) || tipRelated(el)) return true;
        return [...m.addedNodes,...m.removedNodes].some(relevantNode);
    }

    function observe() {
        observer.observe(document.body || document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,attributeFilter:['class','rel','data-subject-id']});
    }

    function scheduleLayout() {
        if (layoutTimer !== null) return;
        layoutTimer = setTimeout(() => {
            layoutTimer = null;
            observer?.disconnect();
            try { doLayout(); }
            catch (e) { console.warn('[日期排序分组] 布局失败',e); }
            finally { if (observer) observe(); }
        },80);
    }

    function start() {
        observer = new MutationObserver(records => { if (records.some(relevantMutation)) scheduleLayout(); });
        observe();
        if (typeof media.addEventListener === 'function') media.addEventListener('change',scheduleLayout);
        else media.addListener(scheduleLayout);
        scheduleLayout();
        registerConfig();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
    else start();
})();
