// <nowiki>
/* globals CloseRrd:true */
(function() {

    if (typeof CloseRrd == 'undefined')
        CloseRrd = {};

    if (typeof CloseRrd.summary == 'undefined') {
        CloseRrd.summary = '關閉請求 via [[User:Xiplus/js/close-rrd.js|close-rrd]]';
    }

    if (typeof CloseRrd.presetcomment == 'undefined') {
        CloseRrd.presetcomment = [
            '刪除。',
            '部份刪除。',
            '未刪除。',
            '未刪除，未達RD2準則。',
            '未刪除，未達RD3準則。',
            '未刪除，頁面已被傳統刪除。',
        ];
    }

    if (mw.config.get('wgPageName') !== 'Wikipedia:修订版本删除请求'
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
                titles: 'Wikipedia:修订版本删除请求',
                formatversion: '2',
                curtimestamp: true,
            }).then(function(data) {
                var page, revision;
                if (!data.query || !data.query.pages) {
                    mw.notify('未能抓取頁面內容（unknown）', { type: 'error' });
                    reject('unknown');
                }
                page = data.query.pages[0];
                if (!page || page.invalid) {
                    mw.notify('未能抓取頁面內容（invalidtitle）', { type: 'error' });
                    reject('invalidtitle');
                }
                if (page.missing) {
                    mw.notify('未能抓取頁面內容（nocreate-missing）', { type: 'error' });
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
        $('#bodyContent').find('.closeRrdBtn').remove();
        var titles = $('.template-Revdel');

        var spanTag = function(color, content) {
            var span = document.createElement('span');
            span.style.color = color;
            span.appendChild(document.createTextNode(content));
            return span;
        };
        var delNode = document.createElement('strong');
        var delLink = document.createElement('a');
        delLink.appendChild(spanTag('Black', '['));
        delLink.appendChild(spanTag('Red', wgULS('关闭', '關閉')));
        delLink.appendChild(spanTag('Black', ']'));
        delNode.setAttribute('class', 'closeRrdBtn');
        delNode.appendChild(delLink);

        titles.each(function(key, current) {
            var node = current.children[0].children[0];
            var title = current.id;

            var tmpNode = delNode.cloneNode(true);
            $(tmpNode.firstChild).click(function() {
                processClose(key + 1, title);
                return false;
            });
            node.insertBefore(tmpNode, node.lastChild)

        });
    }

    function processClose(key, title) {
        mw.loader.using(['vue', '@wikimedia/codex']).then(function(require) {
            var Vue = require('vue');
            var Codex = require('@wikimedia/codex');
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        dialogTitle: '關閉修訂版本刪除請求 - ' + title,
                        statusOptions: [
                            { value: '+', label: '+' },
                            { value: '-', label: '-' },
                            { value: 'OH', label: 'OH' },
                            { value: '新申請', label: '新申請' },
                        ],
                        commentOptions: CloseRrd.presetcomment.map(function(comment) {
                            return { value: comment, label: comment };
                        }),
                        status: '+',
                        quickComment: null,
                        comment: '::',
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
                        processEdit(key, title, this.status, this.comment);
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

    function processEdit(key, title, status, comment) {
        new mw.Api().edit('Wikipedia:修订版本删除请求', function(revision) {
            var content = revision.content;
            const splittoken = 'CLOSE_RRD_SPLIT_TOKEN';
            content = content.replace(/{{Revdel/g, splittoken + '{{Revdel');
            var contents = content.split(splittoken);
            contents[key] = contents[key].trim();
            contents[key] = contents[key].replace(/^(\|\s*status\s*=[ \t]*)(.*)$/m, '$1' + status);
            if (comment.replace(/[\s:*]/g, '') !== '') {
                comment = comment.trim();
                if (comment.search(/[.?!;。？！；]$/) === -1) {
                    comment += '。';
                }
                contents[key] += '\n' + comment + '--~~~~';
            }
            contents[key] += '\n\n';
            content = contents.join("");
            $($('div.mw-parser-output>div.plainlinks')[key - 1]).find('.closeRrdBtn span').css('color', 'grey');
            return {
                text: content,
                basetimestamp: revision.timestamp,
                summary: CloseRrd.summary,
                minor: true,
            };
        }).then(function() {
            mw.notify('已關閉 ' + title);
        }, function(e) {
            if (e == 'editconflict') {
                mw.notify('關閉 ' + title + ' 時發生編輯衝突', { type: 'error' });
            } else {
                mw.notify('關閉 ' + title + ' 時發生未知錯誤：' + e, { type: 'error' });
            }
        });
    }

    function addLinks() {
        getPageContent().then(function(result) {
            window.content = result.content;
            var lenintext = result.content.split("{{Revdel").length - 1;
            if ($('.template-Revdel').length !== lenintext) {
                mw.notify('抓取章節錯誤，在HTML找到 ' + $('div.mw-parser-output>div.plainlinks').length + ' 個章節，在原始碼找到 ' + lenintext + ' 個章節', { type: 'error' });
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
