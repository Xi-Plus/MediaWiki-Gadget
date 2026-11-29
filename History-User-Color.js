(function() {

	if (mw.config.get('wgAction') !== "history") {
		return;
	}

	function isLightText(el) {
		var rgb = getComputedStyle(el).color.match(/\d+/g).map(Number);
		return (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000 >= 128;
	}

	function usercolor() {
		var userlistel = document.getElementsByClassName("mw-userlink");
		if (userlistel.length === 0) {
			return;
		}
		var lightness = isLightText(userlistel[0]) ? 25 : 85;
		var hue = Math.random() * 360;
		var usertocolor = {};
		for (var i = 0; i < userlistel.length; i++) {
			var name = userlistel[i].children[0].innerText;
			if (!Object.prototype.hasOwnProperty.call(usertocolor, name)) {
				usertocolor[name] = 'hsl(' + Math.round(hue) + ', 70%, ' + lightness + '%)';
				hue = (hue + 137.508) % 360;
			}
			userlistel[i].style.background = usertocolor[name];
		}
	}

	var $node = $('<button />', {
		'class': 'historysubmit mw-history-usercolor-button cdx-button',
		'type': 'button',
		'title': '將相同的使用者名稱塗上相同的顏色',
		'text': '使用者名稱上色',
	});
	$node.on('click', usercolor);
	$(".historysubmit.mw-history-compareselectedversions-button").after(document.createTextNode(' '), $node);

})();
