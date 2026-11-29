(function() {

    if (mw.config.get('wgRelevantUserName') === null) {
        return;
    }

    mw.loader.using(['mediawiki.util', 'mediawiki.api', 'vue', '@wikimedia/codex']).then(function(require) {

        if (mw.util.isIPAddress(mw.config.get('wgRelevantUserName'))) {
            return;
        }

        var Vue = require('vue');
        var Codex = require('@wikimedia/codex');

        var REASON_OPTIONS = [
            { value: '[[Project:RD1|RD1]]：明显侵犯版权', label: 'RD1：明显侵犯版权' },
            { value: '[[Project:RD2|RD2]]：针对个人、团体或组织的严重侮辱、贬低或攻击性材料', label: 'RD2：针对个人、团体或组织的严重侮辱、贬低或攻击性材料' },
            { value: '[[Project:RD3|RD3]]：纯粹的扰乱性内容', label: 'RD3：纯粹的扰乱性内容' },
            { value: '[[Project:RD4|RD4]]：非公开的私人信息', label: 'RD4：非公开的私人信息' },
            { value: '[[Project:RD5|RD5]]：删除守则下的有效删除，使用RevisionDelete执行', label: 'RD5：删除守则下的有效删除，使用RevisionDelete执行' },
            { value: '[[Project:RD6|RD6]]：版本删除校正', label: 'RD6：版本删除校正' },
        ];

        function main() {
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        reasonOptions: REASON_OPTIONS,
                        quickReason: null,
                        comment: '',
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
                    onQuickReason: function(value) {
                        if (value) {
                            this.comment += value;
                        }
                        this.quickReason = null;
                    },
                    onPrimary: function() {
                        if (this.comment.trim() !== '') {
                            process(this.comment);
                        } else {
                            mw.notify('動作已取消');
                        }
                        this.open = false;
                    },
                },
                template: '' +
                    '<cdx-dialog v-model:open="open" title="全面刪除於編輯和日誌中的用戶名" :use-close-button="true"' +
                    ' :primary-action="primaryAction" :default-action="defaultAction"' +
                    ' @primary="onPrimary" @default="open = false">' +
                    '<cdx-field><template #label>常見刪除原因</template>' +
                    '<cdx-select :selected="quickReason" :menu-items="reasonOptions" default-label="選擇"' +
                    ' @update:selected="onQuickReason"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>刪除摘要</template>' +
                    '<cdx-text-input v-model="comment"></cdx-text-input>' +
                    '</cdx-field>' +
                    '</cdx-dialog>',
            });
            app.component('cdx-dialog', Codex.CdxDialog);
            app.component('cdx-field', Codex.CdxField);
            app.component('cdx-select', Codex.CdxSelect);
            app.component('cdx-text-input', Codex.CdxTextInput);
            app.mount(mountPoint);
        }

        function process(comment) {
            var badname = mw.config.get('wgRelevantUserName');
            var api = new mw.Api();

            api.get({
                "action": "query",
                "format": "json",
                "list": "logevents",
                "leprop": "ids",
                "leuser": badname,
                "lelimit": "max",
            }).then(function(data) {
                if (data.query.logevents.length == 0) {
                    mw.notify('沒有可刪除的操作者日誌');
                    return;
                }

                var logids = $.map(data.query.logevents, function(e) {
                    return e.logid;
                }).join('|');

                api.postWithEditToken({
                    action: 'revisiondelete',
                    type: 'logging',
                    ids: logids,
                    hide: 'user',
                    reason: comment,
                }).then(function() {
                    mw.notify('成功刪除日誌中的 ' + data.query.logevents.length + ' 個操作者');
                }, function(e) {
                    mw.notify('未知錯誤：' + e);
                });
            });

            api.get({
                "action": "query",
                "format": "json",
                "list": "logevents",
                "leprop": "ids",
                "letitle": "User:" + badname,
                "lelimit": "max",
            }).then(function(data) {
                if (data.query.logevents.length == 0) {
                    mw.notify('沒有可刪除的目標（User）日誌');
                    return;
                }

                var logids = $.map(data.query.logevents, function(e) {
                    return e.logid;
                }).join('|');

                api.postWithEditToken({
                    action: 'revisiondelete',
                    type: 'logging',
                    ids: logids,
                    hide: 'content',
                    reason: comment,
                }).then(function() {
                    mw.notify('成功刪除日誌中的 ' + data.query.logevents.length + ' 個目標（User）');
                }, function(e) {
                    mw.notify('未知錯誤：' + e);
                });
            });

            api.get({
                "action": "query",
                "format": "json",
                "list": "logevents",
                "leprop": "ids",
                "letitle": "User talk:" + badname,
                "lelimit": "max",
            }).then(function(data) {
                if (data.query.logevents.length == 0) {
                    mw.notify('沒有可刪除的目標（User talk）日誌');
                    return;
                }

                var logids = $.map(data.query.logevents, function(e) {
                    return e.logid;
                }).join('|');

                api.postWithEditToken({
                    action: 'revisiondelete',
                    type: 'logging',
                    ids: logids,
                    hide: 'content',
                    reason: comment,
                }).then(function() {
                    mw.notify('成功刪除日誌中的 ' + data.query.logevents.length + ' 個目標（User talk）');
                }, function(e) {
                    mw.notify('未知錯誤：' + e);
                });
            });

            api.get({
                "action": "query",
                "format": "json",
                "list": "usercontribs",
                "uclimit": "max",
                "ucuser": badname,
                "ucprop": "ids|title",
            }).then(function(data) {
                if (data.query.usercontribs.length == 0) {
                    mw.notify('沒有可刪除的編輯');
                    return;
                }

                var diffids = [];
                data.query.usercontribs.forEach(contribution => {
                    if (!Object.hasOwnProperty.call(diffids, contribution.title)) {
                        diffids[contribution.title] = [];
                    }
                    diffids[contribution.title].push(contribution.revid);
                });

                for (const title in diffids) {
                    const ids = diffids[title].join('|');
                    api.postWithEditToken({
                        action: 'revisiondelete',
                        type: 'revision',
                        ids: ids,
                        hide: 'user',
                        reason: comment,
                    }).then(function() {
                        mw.notify('成功刪除 ' + title + ' 的 ' + diffids[title].length + ' 個版本');
                    }, function(e) {
                        mw.notify('刪除 ' + title + ' 時發生未知錯誤：' + e);
                    });
                }
            });
        }

        $(mw.util.addPortletLink('p-cactions', '#', '全面隱藏用戶名')).click(main);

    });

}
)();
