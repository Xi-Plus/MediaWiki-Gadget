(function() {

    if (mw.config.get('wgCanonicalSpecialPageName') !== "Contributions") {
        return;
    }

    mw.loader.using(['mediawiki.util', 'mediawiki.api', 'vue', '@wikimedia/codex']).then(function(require) {
        var Vue = require('vue');
        var Codex = require('@wikimedia/codex');

        var VISIBILITY_FIELDS = [
            { key: 'content', label: '修訂文字' },
            { key: 'comment', label: '編輯摘要' },
            { key: 'user', label: '編輯者的使用者名稱/IP 位址' },
        ];
        var VISIBILITY_CHOICES = [
            { value: 'keep', label: '（不作變更）' },
            { value: 'show', label: '顯示' },
            { value: 'hide', label: '隱藏' },
        ];
        var REASON_OPTIONS = [
            { value: '[[Project:RD1|RD1]]：明显侵犯版权', label: 'RD1：明显侵犯版权' },
            { value: '[[Project:RD2|RD2]]：针对个人、团体或组织的严重侮辱、贬低或攻击性材料', label: 'RD2：针对个人、团体或组织的严重侮辱、贬低或攻击性材料' },
            { value: '[[Project:RD3|RD3]]：纯粹的扰乱性内容', label: 'RD3：纯粹的扰乱性内容' },
            { value: '[[Project:RD4|RD4]]：非公开的私人信息', label: 'RD4：非公开的私人信息' },
            { value: '[[Project:RD5|RD5]]：删除守则下的有效删除，使用RevisionDelete执行', label: 'RD5：删除守则下的有效删除，使用RevisionDelete执行' },
            { value: '[[Project:RD6|RD6]]：版本删除校正', label: 'RD6：版本删除校正' },
            { value: '[[Project:OS|OS1]]：移除未公开私人资料', label: 'OS1：移除未公开私人资料' },
            { value: '[[Project:OS|OS2]]：移除疑诽谤内容：维基媒体基金会要求', label: 'OS2：移除疑诽谤内容：维基媒体基金会要求' },
            { value: '[[Project:OS|OS2]]：移除疑诽谤内容：事实清楚而且没有保留需要', label: 'OS2：移除疑诽谤内容：事实清楚而且没有保留需要' },
            { value: '[[Project:OS|OS3]]：移除侵犯版权内容：维基媒体基金会要求', label: 'OS3：移除侵犯版权内容：维基媒体基金会要求' },
            { value: '[[Project:OS|OS4]]：攻击性用户名', label: 'OS4：攻击性用户名' },
        ];

        function main() {
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        fields: VISIBILITY_FIELDS,
                        choices: VISIBILITY_CHOICES,
                        visibility: { content: 'keep', comment: 'keep', user: 'keep' },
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
                    keysWith: function(choice) {
                        var visibility = this.visibility;
                        return VISIBILITY_FIELDS.filter(function(field) {
                            return visibility[field.key] === choice;
                        }).map(function(field) {
                            return field.key;
                        }).join('|');
                    },
                    onPrimary: function() {
                        if (this.comment.trim() !== '') {
                            process(this.comment, this.keysWith('hide'), this.keysWith('show'));
                        } else {
                            mw.notify('動作已取消');
                        }
                        this.open = false;
                    },
                },
                template: '' +
                    '<cdx-dialog v-model:open="open" title="批量版本刪除" :use-close-button="true"' +
                    ' :primary-action="primaryAction" :default-action="defaultAction"' +
                    ' @primary="onPrimary" @default="open = false">' +
                    '<cdx-field v-for="field in fields" :key="field.key" :is-fieldset="true">' +
                    '<template #label>{{ field.label }}</template>' +
                    '<cdx-radio v-for="choice in choices" :key="choice.value" v-model="visibility[field.key]"' +
                    ' :name="\'mrd-\' + field.key" :input-value="choice.value" :inline="true">{{ choice.label }}</cdx-radio>' +
                    '</cdx-field>' +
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
            app.component('cdx-radio', Codex.CdxRadio);
            app.component('cdx-select', Codex.CdxSelect);
            app.component('cdx-text-input', Codex.CdxTextInput);
            app.mount(mountPoint);
        }

        function process(comment, hide, show) {
            var ids = {};
            $(".mass-revision-delete-checkbox:checked").each(function(i, e) {
                var target = $(e).attr("data-target");
                var id = $(e).attr("data-id");
                if (ids[target] === undefined) {
                    ids[target] = [];
                }
                ids[target].push(id);
            });

            for (var target in ids) {
                processDelete(ids[target].join("|"), hide, show, comment, target, ids[target].length);
            }
        }

        function processDelete(ids, hide, show, comment, target, count) {
            new mw.Api().postWithEditToken({
                action: 'revisiondelete',
                type: 'revision',
                ids: ids,
                hide: hide,
                show: show,
                reason: comment + ' ([[User:Xiplus/js/mass-revision-delete.js|mrd.js]])',
            }).then(function() {
                mw.notify('成功刪除 ' + target + ' 的 ' + count + ' 個版本');
            }, function(e) {
                mw.notify('未知錯誤：' + e);
            });
        }

        $(".mw-revdelundel-link").each(function(i, e) {
            var url = $(e).find("a").attr("href");

            var type = mw.util.getParamValue("type", url);
            if (type != 'revision') return;

            var target = mw.util.getParamValue("target", url);
            var id = mw.util.getParamValue("ids", url);
            var $filter = $('<input />', {
                'type': 'checkbox',
                'class': 'mass-revision-delete-checkbox',
                'data-target': target,
                'data-id': id,
                'name': 'ids[' + id + ']',
            });
            $(e).after($filter);
        });

        mw.loader.getScript('https://meta.wikimedia.org/w/index.php?title=User:Xiplus/js/checkboxShiftClick.js&action=raw&ctype=text/javascript').then(function() {
            $('.mass-revision-delete-checkbox').checkboxShiftClick();
        });

        var $filter = $('<button />', {
            'class': 'mw-ui-button',
            'type': 'button',
            'title': '批量版本刪除',
            'text': '批量版本刪除',
        });
        $filter.on('click', main);
        if ($('.mw-pager-navigation-bar').length > 0) {
            $filter.appendTo($('.mw-contributions-list').parents('#mw-content-text').find('.mw-pager-navigation-bar'));
        } else {
            $filter.insertBefore($('.mw-contributions-list').parents('#mw-content-text').find('.mw-pager-body'));
        }

    });

}
)();
