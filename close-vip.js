// <nowiki>
/* globals CloseVip:true */
(function() {

    if (typeof CloseVip == 'undefined') {
        CloseVip = {};
    }

    if (typeof CloseVip.summary == 'undefined') {
        CloseVip.summary = '關閉報告 via [[User:Xiplus/js/close-vip.js|close-vip]]';
    }

    if (mw.config.get('wgPageName') !== 'Wikipedia:当前的破坏'
        || mw.config.get('wgAction') !== 'view'
        || mw.config.get('wgRevisionId') !== mw.config.get('wgCurRevisionId')) {
        return;
    }

    mw.util.addCSS(`
    a.close-vip-link {
        color: red;
        font-weight: bold;
    }
    a.close-vip-link-closed {
        color: gray;
    }
    `)

    var titles;
    var api = new mw.Api();
    var content, curtimestamp, basetimestamp;

    var getPageContent = function() {
        return new Promise(function(resolve, reject) {
            api.get({
                action: 'query',
                prop: 'revisions',
                rvprop: ['content', 'timestamp'],
                rvslots: '*',
                titles: 'Wikipedia:当前的破坏',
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
                var content = revision.slots.main.content;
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
        $('#bodyContent').find('.close-vip-link').remove();
        titles.each(function(key, current) {
            var title = $(current).find('h2').first().text();

            var sectionid = mw.util.getParamValue('section', $(current).find('.mw-editsection a')[0].href);

            var closeLink = document.createElement('a');
            closeLink.href = '#';
            closeLink.className = 'close-vip-link';
            closeLink.innerText = wgULS('关闭', '關閉');
            $(closeLink).on('click', function() {
                processClose(key, sectionid, title);
                return false;
            });

            var node = current.getElementsByClassName('mw-editsection')[0];
            node.insertBefore(closeLink, node.childNodes[1]);
        });
    }

    var VIP_OPTIONS = [
        { value: '{{VIP|chk}}', label: '檢查中' },
        { value: '{{VIP|m}}', label: '將關注此用戶' },
        { value: '{{VIP|w}}', label: '用戶已獲警告' },
        { value: '{{VIP|i}}', label: '近期編輯未足以用於判斷是否封禁用戶' },
        { value: '{{VIP|f}}', label: '最後警告後無編輯。如用戶繼續進行破壞，請回報' },
        { value: '{{VIP|nesw}}', label: '警告後無編輯。如用戶在獲充分警告後繼續進行破壞，請回報' },
        { value: '{{VIP|4im}}', label: '最近警告不當，4im層級僅適用於嚴重破壞' },
        { value: '{{VIP|ns}}', label: '未獲充分警告。如用戶已獲充分警告並繼續進行破壞，請回報' },
        { value: '{{VIP|dc}}', label: '拒絕' },
        { value: '{{VIP|nv}}', label: '編輯並非破壞。請確保其最近編輯構成破壞後再重新提報' },
        { value: '{{VIP|b}}', label: '拒絕，實際情況可能並非如此（機器人）' },
        { value: '{{VIP|fp}}', label: '錯誤提報，編輯並非破壞（機器人）' },
        { value: '{{VIP|c}}', label: '編輯爭議。請考慮解決爭議，或提報至EWIP' },
        { value: '{{VIP|np}}', label: '封禁乃用以預防破壞而非懲罰' },
        { value: '{{VIP|p}}', label: '已保護頁面' },
        { value: '{{VIP|d}}', label: '已刪除頁面' },
        { value: '{{VIP|n}}', label: '注意' },
        { value: '{{VIP|s}}', label: '疑似共享IP，由多人共用' },
        { value: '{{VIP|in}}', label: '注意：IP位址不適宜實施永久封禁，請參閱封禁方針' },
        { value: '{{VIP|ew}}', label: '此頁僅處理破壞，請轉此處提報編輯戰' },
        { value: '{{VIP|a}}', label: '此頁僅處理破壞，請轉此處提報爭議' },
        { value: '{{VIP|u}}', label: '此頁僅處理破壞，請轉此處提報不當用戶名' },
        { value: '{{VIP|r}}', label: '此頁僅處理破壞，請轉此處提報保護頁面' },
        { value: '{{VIP|sp}}', label: '此頁僅處理破壞，請轉此處提報用戶核查' },
        { value: '{{VIP|e|X}}', label: '陳舊報告，用戶已停止編輯/用戶近期已沒有編輯X' },
        { value: '{{VIP|sn|X}}', label: '報告即時但現已陳舊，用戶最後破壞距今已有X。如用戶再次進行破壞，請回報' },
        { value: '{{VIP|ow|Y}}', label: '陳舊警告，最近警告於Y以前發出' },
        { value: '{{VIP|q}}', label: '問題' },
    ];
    var BLOCK_OPTIONS = [
        { value: '{{Blocked|1天}}', label: '1天' },
        { value: '{{Blocked|1週}}', label: '1週' },
        { value: '{{Blocked|1個月}}', label: '1個月' },
        { value: '{{Blocked|1年}}', label: '1年' },
        { value: '{{Blocked|indef}}', label: '不限期封禁' },
        { value: '{{Blocked|ad=Example|1年}}', label: '已由管理員Example執行封禁1年' },
    ];

    function processClose(key, sectionid, title) {
        mw.loader.using(['vue', '@wikimedia/codex']).then(function(require) {
            var Vue = require('vue');
            var Codex = require('@wikimedia/codex');
            var mountPoint = document.body.appendChild(document.createElement('div'));

            var app = Vue.createMwApp({
                data: function() {
                    return {
                        open: true,
                        dialogTitle: '關閉報告 - ' + title,
                        vipOptions: VIP_OPTIONS,
                        blockOptions: BLOCK_OPTIONS,
                        quickVip: null,
                        quickBlock: null,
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
                    onQuickVip: function(value) {
                        if (value) {
                            this.comment += value;
                        }
                        this.quickVip = null;
                    },
                    onQuickBlock: function(value) {
                        if (value) {
                            this.comment += value;
                        }
                        this.quickBlock = null;
                    },
                    onPrimary: function() {
                        if (this.comment.trim() !== '') {
                            processEdit(key, sectionid, title, this.comment);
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
                    '<cdx-field><template #label><span v-pre>{{VIP}}</span></template>' +
                    '<cdx-select :selected="quickVip" :menu-items="vipOptions" default-label="選擇"' +
                    ' @update:selected="onQuickVip"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label><span v-pre>{{Block}}</span></template>' +
                    '<cdx-select :selected="quickBlock" :menu-items="blockOptions" default-label="選擇"' +
                    ' @update:selected="onQuickBlock"></cdx-select>' +
                    '</cdx-field>' +
                    '<cdx-field><template #label>留言</template>' +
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

    function processEdit(key, sectionid, title, comment) {
        api.edit('Wikipedia:当前的破坏', function() {
            var newtext = content[key + 1].trim();
            comment = comment.trim();
            if (comment !== '') {
                if (comment.search(/[.?!;。？！；]$/) === -1) {
                    comment += '。';
                }
                if (newtext.match(/^\*\s*处理：[ \t]*(<!-- 非管理員僅可標記已執行的封禁，針對提報的意見請放在下一行 -->)?[ \t]*$/m)) {
                    newtext = newtext.replace(/^(\*\s*处理：)[ \t]*(<!-- 非管理員僅可標記已執行的封禁，針對提報的意見請放在下一行 -->)?[ \t]*$/m, '$1' + comment + '--~~~~');

                } else {
                    newtext += '\n* 处理：' + comment + '--~~~~';
                }
            }
            $(titles[key]).find('.close-vip-link').addClass('close-vip-link-closed');
            return {
                text: newtext,
                section: sectionid,
                basetimestamp: basetimestamp,
                starttimestamp: curtimestamp,
                summary: CloseVip.summary,
                minor: true,
            };
        }).then(function() {
            mw.notify('已關閉 ' + title);
        }, function(e) {
            if (e == 'editconflict') {
                mw.notify('關閉 ' + title + ' 時發生編輯衝突，請重新載入頁面', { type: 'error' });
            } else {
                mw.notify('關閉 ' + title + ' 時發生未知錯誤：' + e, { type: 'error' });
            }
        });
    }

    function addLinks() {
        titles = $('#bodyContent').find('.mw-heading2');
        getPageContent().then(function(result) {
            content = result.content;
            curtimestamp = result.curtimestamp;
            basetimestamp = result.basetimestamp;

            const SPLIT_TOKEN = 'CLOSE_SPLIT_TOKEN';
            content = content.replace(/^(==[^=])/gm, SPLIT_TOKEN + '$1').split(SPLIT_TOKEN);

            var lenintext = content.length - 1;
            var leninhtml = titles.length;
            if (leninhtml !== lenintext) {
                mw.notify('抓取章節錯誤，在HTML找到 ' + leninhtml + ' 個二級章節，在原始碼找到 ' + lenintext + ' 個二級章節');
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
