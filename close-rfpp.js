// <nowiki>
/* globals CloseRfpp:true */
(function() {

    if (typeof CloseRfpp == 'undefined')
        CloseRfpp = {};

    if (typeof CloseRfpp.summarySuffix == 'undefined') {
        CloseRfpp.summarySuffix = ' via [[User:Xiplus/js/close-rfpp.js|close-rfpp]]';
    }

    if (mw.config.get('wgPageName') !== 'Wikipedia:请求保护页面'
        || mw.config.get('wgAction') !== 'view'
        || mw.config.get('wgRevisionId') !== mw.config.get('wgCurRevisionId')) {
        return;
    }

    mw.util.addCSS(`
    a.close-rfpp-link {
        color: red;
        font-weight: bold;
    }
    a.close-rfpp-link-closed {
        color: gray;
    }
    `)

    var getPageContent = function() {
        return new Promise(function(resolve, reject) {
            new mw.Api().get({
                action: 'query',
                prop: 'revisions',
                rvprop: ['content', 'timestamp'],
                titles: 'Wikipedia:请求保护页面',
                formatversion: '2',
                curtimestamp: true,
            }).then(function(data) {
                var page, revision;
                if (!data.query || !data.query.pages) {
                    mw.notify('未能抓取頁面內容（unknown）');
                    reject('unknown');
                }
                page = data.query.pages[0];
                if (!page || page.invalid) {
                    mw.notify('未能抓取頁面內容（invalidtitle）');
                    reject('invalidtitle');
                }
                if (page.missing) {
                    mw.notify('未能抓取頁面內容（nocreate-missing）');
                    reject('nocreate-missing');
                }
                revision = page.revisions[0];
                var content = revision.content;
                var basetimestamp = revision.timestamp;
                var curtimestamp = data.curtimestamp;
                resolve({
                    content: content,
                    basetimestamp: basetimestamp,
                    curtimestamp: curtimestamp,
                });
            })
        });
    };

    function showCloseButton() {
        $('#bodyContent').find('.close-rfpp-link').remove();
        var titles = $('#bodyContent').find('.mw-heading2, .mw-heading3');

        titles.each(function(key, current) {
            if (!$(current).hasClass('mw-heading3')) {
                return;
            }
            var title = $(current).find('h3').first().text();

            var sectionid = mw.util.getParamValue('section', $(current).find('.mw-editsection a')[0].href);

            var closeLink = document.createElement('a');
            closeLink.href = '#';
            closeLink.className = 'close-rfpp-link';
            closeLink.innerText = wgULS('关闭', '關閉');
            $(closeLink).on('click', function() {
                processClose(key, sectionid, title);
                return false;
            });

            var node = current.getElementsByClassName('mw-editsection')[0];
            node.insertBefore(closeLink, node.childNodes[1]);
        });
    }

    var RFPP_OPTIONS = [
        { value: '{{RFPP|ch}}', label: '正在檢查以確定是否需要保護' },
        { value: '{{RFPP|do}}', label: '完成' },
        { value: '{{RFPP|no}}', label: '未完成' },
        { value: '{{RFPP|d}}', label: '拒絕' },
        { value: '{{RFPP|pf}}', label: '拒絕，暫時不需要改變目前的保護等級' },
        { value: '{{RFPP|nea}}', label: '拒絕，近期沒有足夠的擾亂性行為使該頁被保護' },
        { value: '{{RFPP|co}}', label: '拒絕，此請求保護可能會額外影響一些正在改善此頁的用戶' },
        { value: '{{RFPP|aiv}}', label: '拒絕，請恰當地警告用戶，如繼續請將用戶報告至當前的破壞' },
        { value: '{{RFPP|np}}', label: '拒絕，不會做出預見性的保護' },
        { value: '{{RFPP|nhr}}', label: '拒絕，模板未有足夠的使用量以使其成為高風險模板' },
        { value: '{{RFPP|dr}}', label: '拒絕，內容爭議。請使用條目的討論頁或以其他形式解決爭論' },
        { value: '{{RFPP|ut}}', label: '拒絕，除非遇到了嚴重或持續的破壞，否則用戶討論頁不會被保護' },
        { value: '{{RFPP|bot}}', label: '拒絕，實際情況可能並非如此（僅用於拒絕機器人的過度提報）' },
        { value: '{{RFPP|b}}', label: '用戶已被封禁' },
        { value: '{{RFPP|tb}}', label: '用戶已被重新封禁，並禁止其編輯自己的討論頁' },
        { value: '{{RFPP|u}}', label: '已解除' },
        { value: '{{RFPP|nu}}', label: '未解除保護' },
        { value: '{{RFPP|cr}}', label: '未解除保護，請在草稿頁創建條目有可靠來源的版本，完成後請重新提交請求或尋求管理員幫助' },
        { value: '{{RFPP|er}}', label: '未解除保護，請在編輯請求以請求對受保護頁面進行特定的更改' },
        { value: '{{RFPP|au}}', label: '已解除保護' },
        { value: '{{RFPP|ap}}', label: '已保護' },
        { value: '{{RFPP|ad}}', label: '已完成' },
        { value: '{{RFPP|q}}', label: '問題', summary: '回應' },
        { value: '{{RFPP|n}}', label: '備註：', summary: '回應' },
        { value: '{{RFPP|w}}', label: '請求者取消' },
        { value: '{{RFPP|ew}}', label: '考慮舉報3RR，這可能是一兩個用戶間的編輯戰' },
    ];
    var RFPP_LEVEL_OPTIONS = [
        { value: 's', label: '半保護X，X過後系統會自動解除此頁保護', summary: '半保護' },
        { value: 'e', label: '延伸確認保護X，X過後系統會自動解除此頁保護', summary: '延伸確認保護' },
        { value: 'tp', label: '模板保護X，X過後系統會自動解除此頁保護', summary: '模板保護' },
        { value: 'p', label: '全保護X，X過後系統會自動解除此頁保護', summary: '全保護' },
        { value: 'm', label: '移動保護X，X過後系統會自動解除此頁保護', summary: '移動保護' },
        { value: 't', label: '白紙保護X ，X過後系統會自動解除此頁保護', summary: '白紙保護' },
    ];
    var RFPP_TIME_OPTIONS = [
        { value: '1天', label: '1天' },
        { value: '3天', label: '3天' },
        { value: '1週', label: '1週' },
        { value: '2週', label: '2週' },
        { value: '1個月', label: '1個月' },
        { value: '3個月', label: '3個月' },
        { value: '6個月', label: '6個月' },
        { value: '1年', label: '1年' },
        { value: 'indef', label: '無限期' },
    ];

    function findOption(options, value) {
        return options.filter(function(option) {
            return option.value === value;
        })[0];
    }

    function processClose(key, sectionid, title) {
        mw.loader.using(['vue', '@wikimedia/codex']).then(function(require) {
            var Vue = require('vue');
            var Codex = require('@wikimedia/codex');
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        dialogTitle: '關閉請求或留言 - ' + title,
                        rfppOptions: RFPP_OPTIONS,
                        levelOptions: RFPP_LEVEL_OPTIONS,
                        timeOptions: RFPP_TIME_OPTIONS,
                        quickRfpp: null,
                        level: null,
                        time: null,
                        comment: '',
                        summary: '回應',
                        primaryAction: { label: '確定', actionType: 'progressive' },
                        defaultAction: { label: '取消' },
                    };
                },
                watch: {
                    open: function(value) {
                        if (!value) {
                            setTimeout(function() {
                                app.unmount();
                                mountPoint.remove();
                            }, 500);
                        }
                    },
                    level: 'onLevelOrTime',
                    time: 'onLevelOrTime',
                },
                methods: {
                    prepareSummary: function() {
                        if (this.summary === '回應') {
                            this.summary = '';
                        }
                        if (this.summary !== '') {
                            this.summary += '，';
                        }
                    },
                    onQuickRfpp: function(value) {
                        var option = findOption(RFPP_OPTIONS, value);
                        if (option) {
                            this.comment += option.value;
                            this.prepareSummary();
                            this.summary += option.summary || option.label;
                        }
                        this.quickRfpp = null;
                    },
                    onLevelOrTime: function() {
                        var level = findOption(RFPP_LEVEL_OPTIONS, this.level);
                        var time = findOption(RFPP_TIME_OPTIONS, this.time);
                        if (!level || !time) {
                            return;
                        }
                        this.comment += '{{RFPP|' + level.value + '|' + time.value + '}}';
                        this.prepareSummary();
                        if (time.value === 'indef') {
                            this.summary += time.label + level.summary;
                        } else {
                            this.summary += level.summary + time.label;
                        }
                        this.level = null;
                        this.time = null;
                    },
                    onPrimary: function() {
                        if (this.comment.trim() !== '') {
                            processEdit(key, sectionid, title, this.comment, this.summary);
                        } else {
                            mw.notify('動作已取消');
                        }
                        this.open = false;
                    },
                },
                template: '' +
                    '<cdx-dialog v-model:open="open" :title="dialogTitle" :use-close-button="true"' +
                    ' :primary-action="primaryAction" :default-action="defaultAction"' +
                    ' @primary="onPrimary" @default="open = false">' +
                    '<cdx-field><template #label><span v-pre>{{RFPP}}</span></template>' +
                    '<cdx-select :selected="quickRfpp" :menu-items="rfppOptions" default-label="選擇"' +
                    ' @update:selected="onQuickRfpp"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label><span v-pre>{{RFPP}}</span>（保護）</template>' +
                    '<cdx-select v-model:selected="level" :menu-items="levelOptions" default-label="選擇等級"' +
                    '></cdx-select> ' +
                    '<cdx-select v-model:selected="time" :menu-items="timeOptions" default-label="選擇時長"' +
                    '></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>留言</template>' +
                    '<cdx-text-input v-model="comment"></cdx-text-input>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>編輯摘要</template>' +
                    '<cdx-text-input v-model="summary"></cdx-text-input>' +
                    '</cdx-field>' +
                    '</cdx-dialog>',
            });
            app.component('cdx-dialog', Codex.CdxDialog);
            app.component('cdx-field', Codex.CdxField);
            app.component('cdx-select', Codex.CdxSelect);
            app.component('cdx-text-input', Codex.CdxTextInput);
            app.mount(mountPoint);
        });
    }

    function processEdit(key, sectionid, title, comment, summary) {
        new mw.Api().edit('Wikipedia:请求保护页面', function(revision) {
            var content = revision.content;
            const splittoken = 'CLOSE_SPLIT_TOKEN';
            content = content.replace(/^==/gm, splittoken + '==');
            var contents = content.split(splittoken);
            var newtext = contents[sectionid];
            newtext = newtext.trim();
            comment = comment.trim();
            if (comment !== '') {
                if (comment.search(/[.?!;。？！；]$/) === -1) {
                    comment += '。';
                }
                newtext += '\n: ' + comment + '--~~~~';
            }
            $($('#bodyContent').find('.mw-heading2, .mw-heading3')[sectionid]).find('.close-rfpp-link').addClass('close-rfpp-link-closed');
            return {
                text: newtext,
                section: sectionid,
                basetimestamp: revision.timestamp,
                summary: '/* ' + title + ' */ ' + summary + CloseRfpp.summarySuffix,
            };
        }).then(function() {
            mw.notify('已修改 ' + title);
        }, function(e) {
            if (e == 'editconflict') {
                mw.notify('修改 ' + title + ' 時發生編輯衝突');
            } else {
                mw.notify('修改 ' + title + ' 時發生未知錯誤：' + e);
            }
        });
    }

    function addLinks() {
        getPageContent().then(function(result) {
            window.content = result.content;
            var lenintext = result.content.split(/^==/gm).length - 2;
            var leninhtml = $('#bodyContent').find('.mw-heading2, .mw-heading3').length - 2;
            if (leninhtml !== lenintext) {
                mw.notify('抓取章節錯誤，在HTML找到 ' + leninhtml + ' 個章節，在原始碼找到 ' + lenintext + ' 個章節');
            } else {
                showCloseButton();
            }
        });
    }

    mw.hook('wikipage.content').add(function(item) {
        if (item.attr('id') === 'mw-content-text') {
            addLinks();
        }
    });

}
)();
// </nowiki>
