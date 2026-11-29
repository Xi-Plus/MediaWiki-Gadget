// <nowiki>
/* globals CloseAffp:true */
(function() {

    if (typeof CloseAffp == 'undefined')
        CloseAffp = {};

    if (typeof CloseAffp.summary == 'undefined') {
        CloseAffp.summary = '關閉報告 via [[User:Xiplus/js/close-affp.js|close-affp]]';
    }

    if (mw.config.get('wgPageName') !== 'Wikipedia:防滥用过滤器/错误报告'
        || mw.config.get('wgAction') !== 'view'
        || mw.config.get('wgRevisionId') !== mw.config.get('wgCurRevisionId')) {
        return;
    }

    var getPageContent = function() {
        return new Promise(function(resolve, reject) {
            new mw.Api().get({
                action: 'query',
                prop: 'revisions',
                rvprop: ['content', 'timestamp'],
                titles: 'Wikipedia:防滥用过滤器/错误报告',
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
        $('#bodyContent').find('.CloseAffpBtn').remove();
        var titles = $('#bodyContent').find('h3');

        titles.each(function(key, current) {
            var title = current.id;
            var node = current.parentNode.getElementsByClassName('mw-editsection')[0];

            var delLink = document.createElement('a');
            delLink.innerText = wgULS('关闭', '關閉');
            delLink.style.color = 'red';
            delLink.style.fontWeight = 'bold';
            delLink.setAttribute('class', 'CloseAffpBtn');
            $(delLink).click(function() {
                processClose(key + 2, title);
                return false;
            });
            node.insertBefore(delLink, node.childNodes[1]);
        });
    }

    var STATUS_OPTIONS = [
        { value: 'cls', label: '關閉' },
        { value: 'res', label: '已解決' },
        { value: 'con', label: '確認' },
        { value: 'fdb', label: '需要反饋' },
        { value: 'reo', label: '重開' },
        { value: 'ack', label: '認知' },
        { value: 'ass', label: '指定' },
        { value: 'new', label: '新近' },
    ];
    var RES_OPTIONS = [
        { value: 'inv', label: '無效' },
        { value: 'res', label: '已解決' },
        { value: 'wnf', label: '未修復' },
        { value: 'fix', label: '已修復' },
        { value: 'none', label: '無' },
        { value: 'lat', label: '待後' },
        { value: 'wfm', label: '無法重現' },
        { value: 'dup', label: '重複' },
    ];
    var COMMENT_OPTIONS = [
        { value: '{{Fixed}}', label: '{{Fixed}}（已修復）' },
        { value: '{{Wontfix}}', label: '{{Wontfix}}（不予修復）' },
        { value: '已協助編輯', label: '已協助編輯' },
        { value: '無效報告', label: '無效報告' },
        { value: '請再次嘗試編輯', label: '請再次嘗試編輯' },
        { value: '請至[[Wikipedia:互助客栈/求助]]尋求協助', label: '請至Wikipedia:互助客栈/求助尋求協助' },
        { value: '請詳閱過濾器的警告訊息', label: '請詳閱過濾器的警告訊息' },
        { value: '過濾器無誤', label: '過濾器無誤' },
        { value: '重複報告', label: '重複報告' },
    ];

    function processClose(sectionid, title) {
        mw.loader.using(['vue', '@wikimedia/codex']).then(function(require) {
            var Vue = require('vue');
            var Codex = require('@wikimedia/codex');
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        dialogTitle: '關閉過濾器錯誤報告 - ' + title,
                        statusOptions: STATUS_OPTIONS,
                        resOptions: RES_OPTIONS,
                        commentOptions: COMMENT_OPTIONS,
                        status: 'cls',
                        res: 'inv',
                        quickComment: null,
                        comment: ':',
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
                },
                methods: {
                    onQuickComment: function(value) {
                        if (value) {
                            this.comment += value;
                        }
                        this.quickComment = null;
                    },
                    onPrimary: function() {
                        processEdit(sectionid, title, this.status, this.res === 'none' ? '' : this.res, this.comment);
                        this.open = false;
                    },
                },
                template: '' +
                    '<cdx-dialog v-model:open="open" :title="dialogTitle" :use-close-button="true"' +
                    ' :primary-action="primaryAction" :default-action="defaultAction"' +
                    ' @primary="onPrimary" @default="open = false">' +
                    '<cdx-field><template #label>狀態</template>' +
                    '<cdx-select v-model:selected="status" :menu-items="statusOptions"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>處理</template>' +
                    '<cdx-select v-model:selected="res" :menu-items="resOptions"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>留言</template>' +
                    '<cdx-select :selected="quickComment" :menu-items="commentOptions" default-label="選擇"' +
                    ' @update:selected="onQuickComment"></cdx-select>' +
                    '<cdx-text-input v-model="comment"></cdx-text-input>' +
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

    function processEdit(sectionid, title, status, res, comment) {
        new mw.Api().edit('Wikipedia:防滥用过滤器/错误报告', function(revision) {
            var content = revision.content;
            const splittoken = 'CLOSE_RRD_SPLIT_TOKEN';
            content = content.replace(/^===/gm, splittoken + '===');
            var contents = content.split(splittoken);
            var newtext = contents[sectionid - 1];
            newtext = newtext.trim();
            newtext = newtext.replace(/{{bugstatus(\|status=[^|\n}]*?)?(\|res=[^|\n}]*?)?}}/, '{{bugstatus|status=' + status + '|res=' + res + '}}');
            if (comment.replace(/[\s:*]/g, '') !== '') {
                comment = comment.trim();
                if (comment.search(/[.?!;。？！；]$/) === -1) {
                    comment += '。';
                }
                newtext += '\n' + comment + '--~~~~';
            }
            newtext += '\n\n';
            $($('#bodyContent').find('h3')[sectionid - 2]).find('.CloseAffpBtn span').css('color', 'grey');
            return {
                text: newtext,
                section: sectionid,
                basetimestamp: revision.timestamp,
                summary: CloseAffp.summary,
                minor: true,
            };
        }).then(function() {
            mw.notify('已關閉 ' + title);
        }, function(e) {
            if (e == 'editconflict') {
                mw.notify('關閉 ' + title + ' 時發生編輯衝突');
            } else {
                mw.notify('關閉 ' + title + ' 時發生未知錯誤：' + e);
            }
        });
    }

    function addLinks() {
        getPageContent().then(function(result) {
            window.content = result.content;
            var lenintext = result.content.split(/^===/gm).length - 1;
            if ($('#bodyContent').find('h3').length !== lenintext) {
                mw.notify('抓取章節錯誤，在HTML找到 ' + $('#bodyContent').find('h3').length + ' 個章節，在原始碼找到 ' + lenintext + ' 個章節');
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
