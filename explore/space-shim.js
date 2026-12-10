// Stands in for the old design-space overlay: code tooltips read the codebook in data.js,
// and a chip opens the Codebook page of the site.
var SPACE_UI = (function () {
	function code(axisId, id) {
		for (var i = 0; i < AXES.length; i++) {
			if (AXES[i].id !== axisId) continue;
			for (var j = 0; j < AXES[i].codes.length; j++) if (AXES[i].codes[j].id === id) return AXES[i].codes[j];
		}
		return null;
	}
	return {
		build: function () { return document.createElement("div"); },
		code: code,
		codeBody: function (c) { return [{ text: c.def, cls: "tip-def" }]; },
		parameter: function () { return null; },
		anchor: function () { return ""; },
		hideTip: function () {},
	};
})();
