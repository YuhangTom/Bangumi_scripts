// ==UserScript==
// @include      /^https://(bgm\.tv|bangumi\.tv|chii\.in)/(anime|book|music|game|real)/(chart|tag|browser)
// ==/UserScript==

(function () {
    'use strict';

    const toolBar = $('#browserTools');
    if (!toolBar.length || $('#btn-subject-hide-collected').length) return;

    $('<style>').text(`
        #browserTools .subject-collection-filter.active {
            background: #0084B4 !important;
            background-color: #0084B4 !important;
            color: #fff !important;
            border: 1px solid #0084B4 !important;
            text-shadow: none !important;
            box-shadow: none !important;
        }
        #browserTools .subject-collection-filter { margin-left: 5px; }
    `).appendTo('head');

    const btnHide = $('<a>', {
        id: 'btn-subject-hide-collected',
        class: 'chiiBtn subject-collection-filter',
        href: 'javascript:;',
        text: '隐藏收藏'
    }).appendTo(toolBar);
    const btnShow = $('<a>', {
        id: 'btn-subject-show-collected',
        class: 'chiiBtn subject-collection-filter',
        href: 'javascript:;',
        text: '只看收藏'
    }).appendTo(toolBar);

    let filter = 'all';

    function runFilter() {
        $('li:has(".collectModify")').toggle(filter !== 'hide');
        $('li:has(".collect_btn")').toggle(filter !== 'show');

        btnHide.toggleClass('active', filter === 'hide')
            .text(filter === 'hide' ? '显示全部' : '隐藏收藏');
        btnShow.toggleClass('active', filter === 'show')
            .text(filter === 'show' ? '显示全部' : '只看收藏');
    }

    btnHide.on('click', function (e) {
        e.preventDefault();
        filter = filter === 'hide' ? 'all' : 'hide';
        runFilter();
    });
    btnShow.on('click', function (e) {
        e.preventDefault();
        filter = filter === 'show' ? 'all' : 'show';
        runFilter();
    });
})();
