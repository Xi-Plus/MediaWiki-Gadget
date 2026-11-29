javascript:
(function() {

	if (!mw.config.get('wgIsProbablyEditable')) {
		return;
	}

	function CreateEditSection(section) {
		var ec = document.createElement("span");
		ec.classList.add("mw-editsection");
		ec.appendChild(document.createElement("span"));
		ec.appendChild(document.createElement("a"));
		ec.appendChild(document.createElement("span"));
		ec.children[0].classList.add("mw-editsection-bracket");
		ec.children[0].appendChild(document.createTextNode("["));
		ec.children[1].href = mw.config.get("wgScriptPath") + '/index.php?title=' + encodeURIComponent(mw.config.get('wgPageName')) + '&action=edit&section=' + section;
		ec.children[1].appendChild(document.createTextNode("編輯"));
		ec.children[2].classList.add("mw-editsection-bracket");
		ec.children[2].appendChild(document.createTextNode("]"));
		return ec;
	}

	mw.hook('wikipage.content').add(function(item) {
		if (item.attr('id') !== 'mw-content-text') {
			return;
		}
		if (item.find(".mw-editsection").length === 0 && item.find(".mw-headline").length !== 0) {
			if ($("#firstHeading .mw-editsection").length === 0) {
				$("#firstHeading")[0].appendChild(CreateEditSection(0));
			}
			item.find(".mw-headline").each(function(i, e) {
				e.appendChild(CreateEditSection(i + 1))
			});
		}
	});

})();
