// <nowiki>
/* globals CloseMove:true */
(function() {

    if (typeof CloseMove == 'undefined')
        CloseMove = {};

    if (typeof CloseMove.summary == 'undefined') {
        CloseMove.summary = ['已完成移動', '未完成移動，未提出理由', '未完成移動，根據討論頁意見', '未完成移動，未有共識'];
    }

    if (typeof CloseMove.summarySuffix == 'undefined') {
        CloseMove.summarySuffix = ' via [[User:Xiplus/js/close-move.js|close-move]]';
    }

    function showCloseButton() {
        $('.close-move-btn').remove();
        var button = document.createElement('a');
        button.className = 'close-move-btn';
        button.innerText = '移除模板';
        button.setAttribute('style', 'font-size: small');
        $(button).click(function() {
            processClose();
            return false;
        });
        $('.box-Requested_move').find('.mbox-text-span > small').last().after(button);
    }

    function processClose() {
        mw.loader.using(['vue', '@wikimedia/codex']).then(function(require) {
            var Vue = require('vue');
            var Codex = require('@wikimedia/codex');
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        summaryOptions: CloseMove.summary.map(function(summary) {
                            return { value: summary, label: summary };
                        }),
                        summary: CloseMove.summary[0],
                        summary2: '',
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
                    onPrimary: function() {
                        processEdit(this.summary, this.summary2);
                        this.open = false;
                    },
                },
                template: '' +
                    '<cdx-dialog v-model:open="open" title="移除移動請求模板" :use-close-button="true"' +
                    ' :primary-action="primaryAction" :default-action="defaultAction"' +
                    ' @primary="onPrimary" @default="open = false">' +
                    '<cdx-field><template #label>編輯摘要</template>' +
                    '<cdx-select v-model:selected="summary" :menu-items="summaryOptions"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>附加理由</template>' +
                    '<cdx-text-input v-model="summary2"></cdx-text-input>' +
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

    function processEdit(reason, reason2) {
        new mw.Api().edit(mw.config.get('wgPageName'), function(revision) {
            var content = revision.content;
            content = content.replace(/\{\{\s*Requested move\s*(\|(?:\{\{[^{}]*\}\}|[^{}])*)?\}\}\s*/i, '');
            if (reason2.trim() !== '') {
                reason += '：' + reason2;
            }
            reason += CloseMove.summarySuffix;
            return {
                text: content,
                basetimestamp: revision.timestamp,
                summary: reason,
                minor: false,
            };
        }).then(function() {
            mw.notify('已移除移動請求模板');
        }, function(e) {
            if (e == 'editconflict') {
                mw.notify('移除移動請求模板時發生編輯衝突');
            } else {
                mw.notify('移除移動請求模板時發生未知錯誤：' + e);
            }
        });
    }

    mw.hook('wikipage.content').add(function(item) {
        if (item.attr('id') === 'mw-content-text' && $('.ambox-move').length > 0) {
            showCloseButton();
        }
    });

}
)();
// </nowiki>
