var shuffling = false;
var picked = null;   // the decisions now marked, kept so a redraw can put the marks back


var PANEL_MIN = 280;
var BOARD_MIN = 520;

function init() {
	order = AXIS_ORDER.slice();
	buildRowsAxis();
	draw();
	drawAxisBar();
	showCount();
	document.body.addEventListener("click", function (e) {
		if (e.target.closest && e.target.closest("#head, #panel")) return;
		clearSelection();
	});
	dragGrip();
	document.addEventListener("keydown", function (e) {
		if (e.key === "Escape") closeLightbox();
	});
	openFromHash();
	window.addEventListener("hashchange", openFromHash);
}

// The address names the open decision by its data ID (#D048), as the gallery does, so a
// decision seen here can be linked to and reopened.
function sceneByKey(k) {
	for (var i = 0; i < SCENES.length; i++) {
		if ("D" + SCENES[i].id === k || SCENES[i].key === k) return SCENES[i];
	}
	return null;
}

function openFromHash() {
	var s = sceneByKey(decodeURIComponent(location.hash.slice(1)));
	if (s) openDecision(s);
}

function setAddress(s) {
	var want = s ? "#D" + s.id : location.pathname + location.search;
	if (s ? location.hash !== want : location.hash) history.replaceState(null, "", want);
}

function setPanelWidth(px) {
	document.body.style.gridTemplateColumns = "minmax(0, 1fr) 6px " + px + "px";
}

function dragGrip() {
	var grip = document.getElementById("grip");
	var queued = false;
	grip.addEventListener("pointerdown", function (e) {
		e.preventDefault();
		grip.setPointerCapture(e.pointerId);
		grip.classList.add("dragging");
	});
	grip.addEventListener("pointermove", function (e) {
		if (!grip.classList.contains("dragging")) return;
		var w = window.innerWidth - e.clientX - 3;
		w = Math.max(PANEL_MIN, Math.min(w, window.innerWidth - BOARD_MIN));
		setPanelWidth(w);
		if (!queued) {
			queued = true;
			requestAnimationFrame(function () { queued = false; redraw(); });
		}
	});
	grip.addEventListener("pointerup", function (e) {
		grip.releasePointerCapture(e.pointerId);
		grip.classList.remove("dragging");
		redraw();
	});
}

function redraw() {
	if (!order) return;
	draw();
	drawAxisBar();
	if (picked) mark(picked);
}

function toggleCounts() {
	counts = !counts;
	document.getElementById("counts").textContent = counts ? "hide numbers" : "show numbers";
	showCount();
	redraw();
}

// The total is a number like the ones on the bars, so it comes and goes with them. It belongs
// beside the title, where it says what the page holds, rather than among the controls.
function showCount() {
	document.getElementById("count").textContent = counts ? "(" + SCENES.length + ")" : "";
}

function toggleShuffle() {
	shuffling = !shuffling;
	document.getElementById("shuffle").textContent =
		shuffling ? "disable shuffling" : "enable shuffling";
	drawAxisBar();
}

function drawAxisBar() {
	document.getElementById("axisbar").style.fontSize = (11 * k).toFixed(1) + "px";
	var bar = document.getElementById("axisbar");
	bar.classList.toggle("locked", !shuffling);
	bar.innerHTML = "";
	bar.style.width = layout.width + "px";
	layout.cols.forEach(function (c) {
		var isRows = (c.axis.id === ROWS_ID);
		var d = document.createElement("div");
		d.className = "axishead";
		d.style.left = (c.x + NODE_W * k / 2) + "px";
		var name = document.createElement("div");
		name.className = "name";
		name.textContent = c.axis.label;
		name.style.color = isRows ? ACCENT : c.axis.ink;
		d.appendChild(name);
		if (!isRows) {
			var i = order.indexOf(c.axis.id);
			var moves = document.createElement("div");
			moves.className = "moves";
			moves.appendChild(mover("‹", i, -1));
			moves.appendChild(mover("›", i, 1));
			d.appendChild(moves);
		}
		bar.appendChild(d);
	});
}

function mover(glyph, i, dir) {
	var b = document.createElement("button");
	b.textContent = glyph;
	b.disabled = (i + dir < 0 || i + dir >= order.length);
	b.onclick = function (e) {
		e.stopPropagation();
		var t = order[i]; order[i] = order[i + dir]; order[i + dir] = t;
		clearSelection();
		redraw();
	};
	return b;
}

function resetAll() {
	order = AXIS_ORDER.slice();
	shuffling = false;
	counts = false;
	document.getElementById("shuffle").textContent = "enable shuffling";
	document.getElementById("counts").textContent = "show numbers";
	showCount();
	document.getElementById("search").value = "";
	clearSelection();
	redraw();
}

function markAll(cls, on) {
	layout.links.forEach(function (b) { b.el.classList.toggle(cls, on(b, "link")); });
	layout.cols.forEach(function (c) {
		c.blocks.forEach(function (b) { b.el.classList.toggle(cls, on(b, "node")); });
	});
}

function selectAll() {
	if (!layout) return;
	openPanel();
	highlight(SCENES);
	listScenes("all decisions", SCENES.length + " decisions", SCENES);
}

function clearSelection() {
	selection = [];
	if (layout) {
		markAll("on", function () { return false; });
		markAll("off", function () { return false; });
		markAll("sel", function () { return false; });
	}
	document.getElementById("panel-body").innerHTML = "";
	setAddress(null);
}

function touches(b, set) {
	return b.scenes.some(function (s) { return set.indexOf(s) >= 0; });
}

function highlight(scenes) {
	picked = scenes;
	mark(scenes);
}

function mark(scenes) {
	markAll("on", function (b) { return touches(b, scenes); });
	markAll("off", function (b) { return !touches(b, scenes); });
	nameRows(scenes);
}

// A row is two or three points tall, so its id is hidden as unreadable when the chart is drawn.
// The rows that are picked out get it back at a legible size -- but only while few are picked,
// since 186 ids one on top of another is not a label, it is a smear.
var NAMED_MAX = 12;

function nameRows(scenes) {
	var rows = (layout.cols[0] || {}).blocks || [];
	var few = scenes && scenes.length && scenes.length <= NAMED_MAX;
	rows.forEach(function (b) {
		var t = b.el && b.el.querySelector("text");
		if (!t) return;
		var on = few && scenes.indexOf(b.scenes[0]) >= 0;
		t.style.display = on ? "" : (t.dataset.hid === "1" ? "none" : "");
		if (on) t.style.fontSize = (11 * k) + "px";
		else if (t.dataset.size) t.style.fontSize = t.dataset.size;
	});
}

// A decision's row is four points tall and the ribbons pass straight over it, so the pointer
// sitting still can be handed back and forth between the two shapes: enter, leave, enter. A
// leave that clears at once takes the marks the next enter has just put up with it, and the
// chart goes blank while the tooltip goes on naming what is under the pointer. So a leave asks
// for the clear and the next enter cancels it.
var hovering = null;
var leaving = null;

function hoverable(node, scenes) {
	node.addEventListener("mouseenter", function () {
		hovering = node;
		clearTimeout(leaving);
		preview(scenes);
	});
	node.addEventListener("mouseleave", function () {
		if (hovering !== node) return;
		hovering = null;
		clearTimeout(leaving);
		leaving = setTimeout(function () {
			if (!hovering) clearPreview();
		}, 40);
	});
}

function preview(scenes) {
	if (selection.length) return;
	markAll("hv", function (b) { return touches(b, scenes); });
	markAll("hvoff", function (b) { return !touches(b, scenes); });
}

function clearPreview() {
	if (!layout) return;
	markAll("hv", function () { return false; });
	markAll("hvoff", function () { return false; });
}

var selection = [];

function selKey(s) { return s.axisId + "\u0000" + s.id; }

function blockOf(axisId, id) {
	for (var i = 0; i < layout.cols.length; i++) {
		var c = layout.cols[i];
		if (c.axis.id !== axisId) continue;
		for (var j = 0; j < c.blocks.length; j++) {
			if (c.blocks[j].id === id) return { axis: c.axis, block: c.blocks[j] };
		}
	}
	return null;
}

function toggle(axisId, id) {
	var k = selKey({ axisId: axisId, id: id }), at = -1;
	for (var i = 0; i < selection.length; i++) if (selKey(selection[i]) === k) at = i;
	if (at >= 0) selection.splice(at, 1);
	else selection.push({ axisId: axisId, id: id });
	applySelection();
}

function applySelection() {
	if (!selection.length) { clearSelection(); return; }
	openPanel();

	var groups = {}, chosen = [], names = [];
	selection.forEach(function (s) {
		var f = blockOf(s.axisId, s.id);
		if (!f) return;
		chosen.push(f.block);
		names.push(f.block.label);
		(groups[s.axisId] = groups[s.axisId] || []).push(f.block);
	});

	var scenes = null;
	Object.keys(groups).forEach(function (a) {
		var union = [];
		groups[a].forEach(function (b) {
			b.scenes.forEach(function (x) { if (union.indexOf(x) < 0) union.push(x); });
		});
		scenes = scenes === null ? union
			: scenes.filter(function (x) { return union.indexOf(x) >= 0; });
	});
	scenes = scenes || [];

	clearPreview();
	highlight(scenes);
	markAll("sel", function (b) { return chosen.indexOf(b) >= 0; });

	if (scenes.length === 1 && selection.length === 1 && selection[0].axisId === ROWS_ID) {
		showScene(scenes[0]);
		return;
	}
	var one = chosen.length === 1 ? chosen[0] : null;
	listScenes(names.join("  +  "),
		scenes.length + " decision" + (scenes.length === 1 ? "" : "s") +
		(chosen.length === 1 ? " carry it" : " carry all of these") +
		(one && one.def ? " — " + one.def : ""), scenes);
}

function showNode(axis, block) { toggle(axis.id, block.id); }

function showRow(block) { toggle(ROWS_ID, block.id); }

function showBand(band) {
	var L = layout.cols[band.gap], R = layout.cols[band.gap + 1];
	var a = { axisId: L.axis.id, id: band.from }, b = { axisId: R.axis.id, id: band.to };
	var have = selection.map(selKey);
	if (have.indexOf(selKey(a)) >= 0 && have.indexOf(selKey(b)) >= 0) {
		selection = selection.filter(function (s) {
			return selKey(s) !== selKey(a) && selKey(s) !== selKey(b);
		});
	} else {
		if (have.indexOf(selKey(a)) < 0) selection.push(a);
		if (have.indexOf(selKey(b)) < 0) selection.push(b);
	}
	applySelection();
}

function searchDecisions(q) {
	q = q.trim().toLowerCase();
	if (!q) { clearSelection(); return; }
	var hits = SCENES.filter(function (s) {
		return haystack(s).indexOf(q) >= 0;
	});
	openPanel();
	if (!hits.length) {
		picked = null;
		mark([]);
		panel().appendChild(h("p", "muted", "nothing matches \u201c" + q + "\u201d"));
		return;
	}
	highlight(hits);
	listScenes("\u201c" + q + "\u201d", hits.length + " decision" + (hits.length === 1 ? "" : "s"), hits);
}

function haystack(s) {
	if (!s._hay) {
		s._hay = ["D" + s.id, s.headline, s.decision, s.context, s.parameter,
			s.film.title, s.film.director, (s.film.year || "")]
			.concat(AXIS_ORDER.map(function (id) { return (s.axes[id] || []).join(" "); }))
			.filter(Boolean).join(" ").toLowerCase();
	}
	return s._hay;
}

function openFrame(url, title, kind) {
	var frame = document.createElement("iframe");
	frame.src = url;
	frame.title = title || "";
	frame.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
	frame.setAttribute("allowfullscreen", "");
	stage(kind || "page", frame);
}

function stage(kind, node) {
	var box = document.getElementById("lightbox");
	var st = document.getElementById("lightbox-stage");
	st.className = kind;
	st.innerHTML = "";
	st.appendChild(node);
	box.hidden = false;
}

// The space is built once and kept: it is the same tree every time, and rebuilding it would
// throw away where the reader had scrolled to.
var spaceView = null;

function openSpace(anchor) {
	spaceView = spaceView || SPACE_UI.build();
	stage("space", spaceView);
	spaceView.parentNode.scrollTop = 0;
	// The mark is one flash, so the one left by the last lookup is cleared before the next.
	var was = spaceView.querySelectorAll(".landed");
	for (var i = 0; i < was.length; i++) was[i].classList.remove("landed");
	if (!anchor) return;
	var target = document.getElementById(anchor);
	if (!target) return;
	target.scrollIntoView({ block: "center" });
	void target.offsetWidth;
	target.classList.add("landed");
}

function sceneById(id) {
	for (var i = 0; i < SCENES.length; i++) if (SCENES[i].id === id) return SCENES[i];
	return null;
}

function openDecision(s) {
	openPanel();
	highlight([s]);
	showScene(s);
}

function embedUrl(one) {
	var url = one.url || "";
	var at = one.claim_seconds || stamp(one.claim_timestamp);
	var m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]{6,})/);
	if (m) return "https://www.youtube.com/embed/" + m[1] + "?start=" + (at || 0) + "&rel=0&autoplay=1";
	m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
	if (m) return "https://player.vimeo.com/video/" + m[1] + (at ? "#t=" + at + "s" : "");
	return "";
}

function closeLightbox(e) {
	if (e) {
		if (e.target && e.target.closest && e.target.closest("#lightbox-stage")
			&& e.target.tagName !== "IMG") return;
		e.stopPropagation();
	}
	document.getElementById("lightbox").hidden = true;
	document.getElementById("lightbox-stage").innerHTML = "";
}

function panel() {
	var p = document.getElementById("panel-body");
	p.innerHTML = "";
	return p;
}

function openPanel() {
	if (!document.body.classList.contains("no-panel")) return;
	document.body.classList.remove("no-panel");
	document.getElementById("details").textContent = "hide details";
	redraw();
}

function toggleDetails() {
	var off = document.body.classList.toggle("no-panel");
	document.getElementById("details").textContent = off ? "show details" : "hide details";
	redraw();
}

function listScenes(title, sub, scenes) {
	var p = panel();
	setAddress(null);
	scenes.forEach(function (s) {
		var d = document.createElement("div");
		d.className = "scene";
		var f = h("div", "", "");
		f.innerHTML = '<span class="scene-film"></span> <span class="scene-year"></span>';
		f.querySelector(".scene-film").textContent = s.film.title;
		f.querySelector(".scene-year").textContent = s.film.year || "";
		d.appendChild(f);
		d.appendChild(h("p", "scene-head", s.headline || s.decision));
		d.appendChild(chips(s));
		d.onclick = function (e) {
			e.stopPropagation();
			highlight([s]);
			showScene(s, title, sub, scenes);
		};
		p.appendChild(d);
	});
}

function chips(s) {
	var row = document.createElement("div");
	row.className = "chiprow";
	AXIS_ORDER.forEach(function (id) {
		var axis = axisById(id);
		(s.axes[id] || []).forEach(function (c) {
			var el = h("span", "chip", c);
			el.style.background = axis.ink;
			row.appendChild(el);
		});
	});
	return row;
}

function showScene(s, backTitle, backSub, backScenes) {
	var p = panel();
	setAddress(s);
	if (backTitle) {
		var b = h("span", "back", "\u2039 Back");
		b.onclick = function (e) {
			e.stopPropagation();
			highlight(backScenes);
			listScenes(backTitle, backSub, backScenes);
		};
		p.appendChild(b);
	}

	var d = document.createElement("div");
	d.className = "detail";
	d.appendChild(h("p", "panel-id", "[D" + s.id + "]"));
	d.appendChild(h("p", "panel-title", s.film.title + (s.film.year ? " (" + s.film.year + ")" : "")));
	d.appendChild(h("p", "panel-sub", s.film.director || ""));
	if (s.image) {
		var fig = document.createElement("figure");
		fig.className = "still";
		var img = document.createElement("img");
		img.src = s.image;
		img.alt = s.film.title;
		fig.appendChild(img);
		if (s.credit) {
			var cap = document.createElement("figcaption");
			cap.innerHTML = s.credit + " Reproduced for scholarly analysis.";
			fig.appendChild(cap);
		}
		d.appendChild(fig);
	}
	sourceBlock(d, s.source);
	section(d, "excerpt", s.excerpt, "excerpt");
	section(d, "scene description", explain(s));
	CARD_AXES.forEach(function (id) {
		capsules(d, id, id === "craft" ? craftPaths(s) : (s.axes[id] || []));
	});
	p.appendChild(d);
}

var CARD_AXES = ["intent", "approach", "craft", "reach", "effect", "entry_point"];

function explain(s) {
	return [s.context, s.decision].filter(Boolean).join(" ");
}

function craftPaths(s) {
	return (s.parameter || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
}

// A chip carries the space with it. The definition the paper prints sits on the chip, and
// clicking opens the space at the row it came from, so reading a card never means holding the
// vocabulary in your head or leaving for another page.
function capsules(parent, axisId, values) {
	if (!values.length) return;
	var axis = axisById(axisId);
	parent.appendChild(h("h3", "", axis.label));
	var row = h("div", "chiprow", "");
	values.forEach(function (v) {
		var el = h("span", "chip", v);
		el.style.background = axis.ink;
		var at = axisId === "craft" ? paramAnchor(v) : codeAnchor(axisId, v);
		if (at) {
			el.classList.add("chip-def");
			el.onclick = function (e) {
				e.stopPropagation();
				SPACE_UI.hideTip();
				openSpace(at.anchor);
			};
		}
		row.appendChild(el);
	});
	parent.appendChild(row);
}

function codeAnchor(axisId, id) {
	var c = SPACE_UI.code(axisId, id);
	if (!c) return null;
	return { title: c.label, body: SPACE_UI.codeBody(c), anchor: "sp-" + axisId + "-" + id };
}

function paramAnchor(path) {
	var p = SPACE_UI.parameter(path);
	if (!p) return null;
	return {
		title: p.name,
		body: [
			{ text: p.question, cls: "tip-def" },
			{ label: "Presets:", text: (p.presets || []).join(", ") },
		],
		anchor: SPACE_UI.anchor(path),
	};
}

function section(parent, label, text, cls) {
	if (!text) return;
	parent.appendChild(h("h3", "", label));
	parent.appendChild(h("p", cls || "", text));
}

function videoAt(one) {
	var url = one.url;
	if (!/youtu\.?be|vimeo/.test(url)) return url;
	var at = one.claim_seconds || stamp(one.claim_timestamp);
	if (!at) return url;
	return url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + at;
}

function stamp(text) {
	if (!text) return 0;
	var parts = String(text).split(":").map(Number);
	if (parts.some(isNaN)) return 0;
	return parts.reduce(function (a, b) { return a * 60 + b; }, 0);
}

// "Bordwell, David and Thompson, Kristin. 2017. Film Art ..." -> "Bordwell et al. (2017)"
function sourceName(one) {
	var m = /^(.*?)\.\s*(\d{4})\.\s*([^.]*)/.exec(one.ref || "");
	if (!m) return "Source";
	var authors = m[1].split(" and ");
	var last = authors[0].split(",")[0].trim();
	var who = authors.length > 2 ? last + " et al." : authors.length === 2 ? last + " and " + authors[1].split(",")[0].trim() : last;
	return who + " (" + m[2] + "), " + m[3].trim();
}

function sourceBlock(parent, src) {
	var list = Array.isArray(src) ? src : (src && (src.ref || src.id) ? [src] : []);
	if (!list.length) return;
	parent.appendChild(h("h3", "", "source"));
	var row = h("div", "chiprow", "");
	list.forEach(function (one) {
		var at = one.page ? "p. " + one.page : (one.claim_timestamp || "");
		var label = one.n ? "Source [" + one.n + "]" : (one.id ? sourceName(one) : "Drawn from");
		var chip = h("span", "chip src", label);
		if (one.url) {
			var a = document.createElement("a");
			a.href = videoAt(one);
			a.target = "_blank";
			a.rel = "noopener";
			var embed = embedUrl(one);
			if (embed) {
				a.onclick = function (e) {
					if (e.metaKey || e.ctrlKey || e.shiftKey) return;
					e.preventDefault();
					e.stopPropagation();
					openFrame(embed, one.ref || "", "video");
				};
			}
			a.appendChild(chip);
			row.appendChild(a);
		} else {
			row.appendChild(chip);
		}
	});
	parent.appendChild(row);
}

function h(tag, cls, text) {
	var n = document.createElement(tag);
	if (cls) n.className = cls;
	if (text) n.textContent = text;
	return n;
}
