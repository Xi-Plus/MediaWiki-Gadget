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

    function processClose(key, sectionid, title) {
        mw.loader.using(['jquery.ui'], function() {
            var html = '<div>';
            html += '{{RFPP}}<br>';
            html += '<select class="rfpp">';
            html += '<option value="">選擇</option>';
            html += '<option value="{{RFPP|ch}}">正在檢查以確定是否需要保護</option>';
            html += '<option value="{{RFPP|do}}">完成</option>';
            html += '<option value="{{RFPP|no}}">未完成</option>';
            html += '<option value="{{RFPP|d}}">拒絕</option>';
            html += '<option value="{{RFPP|pf}}">拒絕，暫時不需要改變目前的保護等級</option>';
            html += '<option value="{{RFPP|nea}}">拒絕，近期沒有足夠的擾亂性行為使該頁被保護</option>';
            html += '<option value="{{RFPP|co}}">拒絕，此請求保護可能會額外影響一些正在改善此頁的用戶</option>';
            html += '<option value="{{RFPP|aiv}}">拒絕，請恰當地警告用戶，如繼續請將用戶報告至當前的破壞</option>';
            html += '<option value="{{RFPP|np}}">拒絕，不會做出預見性的保護</option>';
            html += '<option value="{{RFPP|nhr}}">拒絕，模板未有足夠的使用量以使其成為高風險模板</option>';
            html += '<option value="{{RFPP|dr}}">拒絕，內容爭議。請使用條目的討論頁或以其他形式解決爭論</option>';
            html += '<option value="{{RFPP|ut}}">拒絕，除非遇到了嚴重或持續的破壞，否則用戶討論頁不會被保護</option>';
            html += '<option value="{{RFPP|bot}}">拒絕，實際情況可能並非如此（僅用於拒絕機器人的過度提報）</option>';
            html += '<option value="{{RFPP|b}}">用戶已被封禁</option>';
            html += '<option value="{{RFPP|tb}}">用戶已被重新封禁，並禁止其編輯自己的討論頁</option>';
            html += '<option value="{{RFPP|u}}">已解除</option>';
            html += '<option value="{{RFPP|nu}}">未解除保護</option>';
            html += '<option value="{{RFPP|cr}}">未解除保護，請在草稿頁創建條目有可靠來源的版本，完成後請重新提交請求或尋求管理員幫助</option>';
            html += '<option value="{{RFPP|er}}">未解除保護，請在編輯請求以請求對受保護頁面進行特定的更改</option>';
            html += '<option value="{{RFPP|au}}">已解除保護</option>';
            html += '<option value="{{RFPP|ap}}">已保護</option>';
            html += '<option value="{{RFPP|ad}}">已完成</option>';
            html += '<option value="{{RFPP|q}}" data-summary="回應">問題</option>';
            html += '<option value="{{RFPP|n}}" data-summary="回應">備註：</option>';
            html += '<option value="{{RFPP|w}}">請求者取消</option>';
            html += '<option value="{{RFPP|ew}}">考慮舉報3RR，這可能是一兩個用戶間的編輯戰</option>';
            html += '</select><br>';
            html += '{{RFPP}}（保護）<br>';
            html += '<select class="rfpp2">';
            html += '<option value="">選擇等級</option>';
            html += '<option value="s" data-summary="半保護">半保護X，X過後系統會自動解除此頁保護</option>';
            html += '<option value="e" data-summary="延伸確認保護">延伸確認保護X，X過後系統會自動解除此頁保護</option>';
            html += '<option value="tp" data-summary="模板保護">模板保護X，X過後系統會自動解除此頁保護</option>';
            html += '<option value="p" data-summary="全保護">全保護X，X過後系統會自動解除此頁保護</option>';
            html += '<option value="m" data-summary="移動保護">移動保護X，X過後系統會自動解除此頁保護</option>';
            html += '<option value="t" data-summary="白紙保護">白紙保護X ，X過後系統會自動解除此頁保護</option>';
            html += '</select>';
            html += '<select class="rfpptime">';
            html += '<option value="">選擇時長</option>';
            html += '<option value="1天">1天</option>';
            html += '<option value="3天">3天</option>';
            html += '<option value="1週">1週</option>';
            html += '<option value="2週">2週</option>';
            html += '<option value="1個月">1個月</option>';
            html += '<option value="3個月">3個月</option>';
            html += '<option value="6個月">6個月</option>';
            html += '<option value="1年">1年</option>';
            html += '<option value="indef">無限期</option>';
            html += '</select><br>';
            html += '留言<br>';
            html += '<input type="text" class="comment" size="85"><br>';
            html += '編輯摘要<br>';
            html += '<input type="text" class="summary" size="85" value="回應">';
            html += '</div>';
            $(html).dialog({
                title: '關閉請求或留言 - ' + title,
                minWidth: 590,
                minHeight: 150,
                buttons: [{
                    text: '確定',
                    click: function() {
                        if ($(this).find('.comment').val().trim() !== '') {
                            processEdit(
                                key,
                                sectionid,
                                title,
                                $(this).find('.comment').val(),
                                $(this).find('.summary').val()
                            );
                        } else {
                            mw.notify('動作已取消');
                        }
                        $(this).dialog('close');
                    },
                }, {
                    text: '取消',
                    click: function() {
                        $(this).dialog('close');
                    },
                }],
            });
            $('.rfpp').on('change', function(e) {
                var comment = $(e.target).parent().find(".comment");
                var rfpp = $(e.target).parent().find(".rfpp");
                var summary = $(e.target).parent().find(".summary");
                if (rfpp.val() != '') {
                    comment.val(comment.val() + rfpp.val());

                    if (summary.val() === '回應') {
                        summary.val('');
                    }
                    if (summary.val() !== '') {
                        summary.val(summary.val() + '，');
                    }
                    var option = $('option:selected', rfpp);
                    var dataSummary = option.attr('data-summary');
                    if (dataSummary) {
                        summary.val(summary.val() + dataSummary);
                    } else {
                        summary.val(summary.val() + option.text());
                    }

                    rfpp.val('');
                }
            });
            function selectRFPP2(e) {
                var comment = $(e.target).parent().find(".comment");
                var rfpp2 = $(e.target).parent().find(".rfpp2");
                var rfpptime = $(e.target).parent().find(".rfpptime");
                var summary = $(e.target).parent().find(".summary");
                if (rfpp2.val() != '' && rfpptime.val() != '') {
                    comment.val(comment.val() + '{{RFPP|' + rfpp2.val() + '|' + rfpptime.val() + '}}');

                    if (summary.val() === '回應') {
                        summary.val('');
                    }
                    if (summary.val() !== '') {
                        summary.val(summary.val() + '，');
                    }
                    var dataSummary = $('option:selected', rfpp2).attr('data-summary');
                    if (dataSummary) {
                        if (rfpptime.val() === 'indef') {
                            summary.val(summary.val() + $('option:selected', rfpptime).text() + dataSummary);
                        } else {
                            summary.val(summary.val() + dataSummary + $('option:selected', rfpptime).text());
                        }
                    } else {
                        summary.val('回應');
                    }

                    rfpp2.val('');
                    rfpptime.val('');
                }
            }
            $('.rfpp2').on('change', selectRFPP2);
            $('.rfpptime').on('change', selectRFPP2);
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
