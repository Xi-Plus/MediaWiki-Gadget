/*
 * 修改自 https://zh.wikipedia.org/w/index.php?title=User:WhitePhosphorus/js/rrd.js&oldid=48433837
 */

(function() {

	if (mw.config.get('wgCanonicalSpecialPageName') !== "Contributions") {
		return;
	}

	mw.loader.using(['vue', '@wikimedia/codex']).then(function(require) {
		var Vue = require('vue');
		var Codex = require('@wikimedia/codex');

		var config = { 'pagename': '', 'comment': '', 'diffbytes1': '', 'diffbytes2': '' };

		var app = Vue.createMwApp({
			data: function() {
				return {
					open: false,
					config: config,
					primaryAction: { label: '篩選', actionType: 'progressive' },
					defaultAction: { label: '取消' },
				};
			},
			methods: {
				onPrimary: function() {
					this.open = false;
					filter();
				},
			},
			template: '' +
				'<cdx-dialog v-model:open="open" title="篩選使用者貢獻" :use-close-button="true"' +
				' :primary-action="primaryAction" :default-action="defaultAction"' +
				' @primary="onPrimary" @default="open = false">' +
				'<cdx-field><template #label>頁面名稱</template>' +
				'<cdx-text-input v-model="config.pagename"></cdx-text-input>' +
				'</cdx-field>' +
				'<cdx-field><template #label>編輯摘要</template>' +
				'<cdx-text-input v-model="config.comment"></cdx-text-input>' +
				'</cdx-field>' +
				'<cdx-field><template #label>變更大小（最小值 ≤ 變更大小 ≤ 最大值）</template>' +
				'<cdx-text-input v-model="config.diffbytes1" input-type="number" placeholder="最小值"></cdx-text-input>' +
				'<cdx-text-input v-model="config.diffbytes2" input-type="number" placeholder="最大值"></cdx-text-input>' +
				'</cdx-field>' +
				'</cdx-dialog>',
		});
		app.component('cdx-dialog', Codex.CdxDialog);
		app.component('cdx-field', Codex.CdxField);
		app.component('cdx-text-input', Codex.CdxTextInput);
		var vm = app.mount(document.body.appendChild(document.createElement('div')));
		config = vm.config;

		function main() {
			vm.open = true;
		}

		function filter() {
			var regexUsername = null,
				regexComment = null;
			if (config.pagename !== '') {
				regexUsername = new RegExp(config.pagename);
			}
			if (config.comment !== '') {
				regexComment = new RegExp(config.comment);
			}
			$('.mw-contributions-list>li').each(function(i, e) {
				if (regexUsername && !$(e).find('.mw-contributions-title').text().match(regexUsername)) {
					$(e).hide();
					return;
				}
				if (regexComment && !$(e).find('.comment').text().match(regexComment)) {
					$(e).hide();
					return;
				}
				let diffBytes = parseInt($(e).find('.mw-diff-bytes').text().replace('−', '-').replaceAll(',', ''));
				if (!isNaN(diffBytes)) {
					if (config.diffbytes1 && diffBytes < config.diffbytes1) {
						$(e).hide();
						return;
					}
					if (config.diffbytes2 && diffBytes > config.diffbytes2) {
						$(e).hide();
						return;
					}
				}
				$(e).show();
			});
		}

		var $filter = $('<button />', {
			'class': 'mw-ui-button',
			'type': 'button',
			'title': '對使用者貢獻進行篩選',
			'text': '篩選使用者貢獻',
		});
		$filter.on('click', main);
		$filter.appendTo($('.mw-pager-navigation-bar'));

	});

})();
