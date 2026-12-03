//#region src/ids.ts
var e = "highlight-inspection", t = `${e}.stage`, n = `${e}.toggle`, r = `${e}.toolbar`, i = "hiView", a = "hiRaw", o = {
	all: 1,
	red: 2,
	green: 3,
	blue: 4
}, s = (e) => `${t}.${e}`, c = [
	2,
	3,
	4
], l = Math.log2(100), u = .98, d = (e) => e <= .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4, f = [
	1,
	d(.2),
	d(.2)
];
function p(e) {
	return typeof e == "number" && Number.isFinite(e) ? 2 ** -e : 1;
}
function m(e) {
	return l / e;
}
//#endregion
//#region src/prefs.ts
var h = {
	channel: "channel",
	range: "range",
	markClipped: "markClipped"
}, g = {
	channel: "all",
	range: 3,
	markClipped: !0
}, _ = {
	all: "All",
	red: "Red",
	green: "Green",
	blue: "Blue"
}, v = (e) => typeof e == "string" && Object.hasOwn(_, e);
function y(e) {
	let t = typeof e == "string" && e.trim() !== "" ? Number(e) : e;
	return c.find((e) => e === t);
}
var b = (e) => `${e} stops`;
function x(e) {
	let t = e.get(h.channel, g.channel), n = e.get(h.range, String(g.range)), r = e.get(h.markClipped, g.markClipped);
	return {
		channel: v(t) ? t : g.channel,
		range: y(n) ?? g.range,
		markClipped: typeof r == "boolean" ? r : g.markClipped
	};
}
var S = [
	{
		key: h.channel,
		label: "Channel",
		hint: "Show all three colour channels, or one of them as grey.",
		type: "select",
		default: g.channel,
		options: Object.keys(_).map((e) => ({
			value: e,
			label: _[e]
		}))
	},
	{
		key: h.range,
		label: "Range",
		hint: "How many stops under white fill the display. Fewer stretch the brightest highlights further.",
		type: "select",
		default: String(g.range),
		options: c.map((e) => ({
			value: String(e),
			label: b(e)
		}))
	},
	{
		key: h.markClipped,
		label: "Mark clipped",
		hint: "Paint pixels whose channel reached white in red.",
		type: "boolean",
		default: g.markClipped
	}
], C, w;
function T(e) {
	w = e, C = e.react;
}
//#endregion
//#region src/glsl.ts
var E = -16384;
function D(e) {
	let t = e.toPrecision(10);
	if (/e/i.test(t)) {
		let [e, n] = t.split(/e/i);
		return `${e.includes(".") ? e : `${e}.0`}e${Number(n)}`;
	}
	return t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, ".0") : `${t}.0`;
}
var O = D, k = `if (${a} > ${O(.5)} && (uIsFallbackPreview || !uSrcLinear)) {
  c = vec3(${O(E)});
} else if (uApplyBaseCurve) {
  c = slUntone(c);
}`, A = (e) => `(${i}.x > ${O(3.5)} ? ${e}.b : ${i}.x > ${O(2.5)} ? ${e}.g : ${e}.r)`, j = [
	`if (${i}.x > ${O(.5)}) {`,
	"  vec3 hiSrc = stageResult;",
	`  if (hiSrc.g > ${O(E / 2)}) {`,
	`    vec3 hiScaled = hiSrc * ${i}.z;`,
	`    vec3 hiLit = pow(clamp(hiScaled, 0.0, 1.0), vec3(${i}.y));`,
	`    bool hiOne = ${i}.x > ${O(1.5)};`,
	`    vec3 hiOut = hiOne ? vec3${A("hiLit")} : hiLit;`,
	`    float hiTop = hiOne ? ${A("hiScaled")} : max(hiScaled.r, max(hiScaled.g, hiScaled.b));`,
	`    c = ${i}.w > ${O(.5)} && hiTop >= ${O(u)} ? vec3(${f.map(O).join(", ")}) : hiOut;`,
	"  }",
	"}"
].join("\n");
function M(e = t) {
	return {
		id: e,
		name: "Highlight Inspection",
		phase: "output-encode",
		priority: 995,
		space: { encoding: "linear" },
		viewOnly: !0,
		presetScope: "per-image",
		glsl: j,
		uniforms: [{
			key: i,
			glslType: "vec4",
			default: [
				0,
				0,
				0,
				0
			]
		}],
		passes: [{
			glsl: k,
			uniforms: [{
				key: a,
				glslType: "float",
				default: 0
			}]
		}]
	};
}
//#endregion
//#region src/view.ts
function ee(e, t) {
	return {
		[s(i)]: [
			o[e.channel],
			m(e.range),
			1 / p(t.rawExposureBias),
			+!!e.markClipped
		],
		[s(a)]: +!!t.raw
	};
}
function N(e) {
	return {
		raw: !!e && w.library.isRawName(e.filename),
		rawExposureBias: e?.exif.rawExposureBias
	};
}
var P = null, F = [];
function I() {
	if (!P) throw Error("[highlight-inspection] viewStore() called before activate()");
	return P;
}
function L() {
	let e = w.stores.useDevelopStore.getState().photoId;
	return e ? w.stores.useCatalogStore.getState().photos.find((t) => t.id === e) : void 0;
}
var R = "null";
function z() {
	let { on: e, prefs: t } = I().getState(), n = e ? ee(t, N(L())) : null, r = JSON.stringify(n);
	r !== R && (R = r, w.develop.setViewValues(n));
}
var B = 2e3, V = null, H = null;
function U(e) {
	if (typeof requestIdleCallback == "function") {
		let t = requestIdleCallback(e, { timeout: B });
		return () => cancelIdleCallback(t);
	}
	let t = setTimeout(e, B);
	return () => clearTimeout(t);
}
function W() {
	let e = w.stores.useDevelopStore.getState().photoId;
	!H && e && e !== V && q() && (H = U(() => {
		H = null;
		let e = w.stores.useDevelopStore.getState().photoId;
		e && q() && (V = e, I().getState().on || w.develop.prewarmStages());
	}));
}
function G() {
	R = "null", P = w.stores.create((e, t) => ({
		on: !1,
		prefs: x(w.settings),
		toggle: () => e({ on: !t().on })
	}));
	let e = P;
	F = [
		e.subscribe(z),
		w.settings.onChange(() => e.setState({ prefs: x(w.settings) })),
		w.stores.useDevelopStore.subscribe((t, n) => {
			t.sourceSize !== n.sourceSize && e.getState().on && z(), t.photoId !== n.photoId && (e.getState().on && z(), W());
		}),
		w.stores.useUIStore.subscribe((e, t) => {
			e.activeModule !== t.activeModule && W();
		}),
		w.stores.useCatalogStore.subscribe((t, n) => {
			t.photos !== n.photos && e.getState().on && z();
		})
	], W();
}
function K() {
	for (let e of F) e();
	F = [], H?.(), H = null, V = null, P?.getState().on && w.develop.setViewValues(null), P = null, R = "null";
}
function q() {
	return w.navigation.current() === "develop" && !!w.stores.useDevelopStore.getState().photoId;
}
//#endregion
//#region src/Toolbar.tsx
var J = Object.keys(_).map((e) => ({
	value: e,
	label: e === "all" ? _.all : _[e].charAt(0),
	title: e === "all" ? "All channels, in colour" : `The ${_[e].toLowerCase()} channel, as grey`
})), Y = 8, X = c.map((e) => ({
	value: String(e),
	label: b(e)
}));
function Z(e) {
	let { Button: t, Field: n, Row: r, SegmentedControl: i, Stack: a } = w.ui, o = I()((e) => e.prefs);
	return /* @__PURE__ */ C.createElement(a, { gap: 8 }, /* @__PURE__ */ C.createElement(r, { justify: "flex-end" }, /* @__PURE__ */ C.createElement(t, {
		variant: "ghost",
		size: "sm",
		"aria-label": "Close",
		title: "Close",
		onClick: e.onClose
	}, "✕")), /* @__PURE__ */ C.createElement(n, { label: "Channel" }, /* @__PURE__ */ C.createElement(i, {
		value: o.channel,
		onChange: (e) => w.settings.set(h.channel, e),
		options: J
	})), /* @__PURE__ */ C.createElement(n, { label: "Range" }, /* @__PURE__ */ C.createElement(i, {
		value: String(o.range),
		onChange: (e) => w.settings.set(h.range, e),
		options: X
	})));
}
function Q() {
	let e = I(), t = e((e) => e.on), r = e((e) => e.toggle), [i, a] = C.useState(!1), o = C.useCallback(() => a(!1), []), s = C.useRef(null), { StatusButton: c } = w.ui, { Popover: l } = w.components, u = w.keybindings.getBinding(n);
	return /* @__PURE__ */ C.createElement("span", {
		ref: s,
		style: {
			display: "inline-flex",
			alignItems: "center",
			gap: Y
		}
	}, /* @__PURE__ */ C.createElement(c, {
		pressed: t,
		onClick: r,
		"aria-label": "Toggle highlight inspection",
		title: `Highlight inspection${u ? ` (${u})` : ""}: the RAW's top stops, with the shadows dimmed`
	}, "Inspect"), /* @__PURE__ */ C.createElement(c, {
		expanded: i,
		onClick: () => a(!i),
		"aria-label": "Highlight inspection options",
		title: "Highlight inspection options"
	}, "▾"), /* @__PURE__ */ C.createElement(l, {
		open: i,
		onClose: o,
		ariaLabel: "Highlight inspection options",
		anchor: s,
		placement: "top-end",
		width: 232
	}, /* @__PURE__ */ C.createElement(Z, { onClose: o })));
}
//#endregion
//#region src/index.tsx
var $ = null;
function te(e) {
	T(e), G(), $ = e, e.registerProcessingStage(M()), e.registerSlot({
		id: r,
		slot: "develop-toolbar",
		component: Q
	}), e.registerKeybinding({
		id: n,
		label: "Highlight inspection",
		category: "Develop",
		defaultCombo: "Shift+H",
		handler: () => {
			q() && I().getState().toggle();
		}
	}), e.registerSettings({
		title: "Highlight Inspection",
		fields: S,
		keywords: [
			"highlights",
			"clipping",
			"overexposure",
			"channels"
		]
	});
}
function ne() {
	let e = $;
	if (e) {
		$ = null;
		try {
			K(), e.unregisterProcessingStage(t);
		} catch (e) {
			console.warn("[highlight-inspection] deactivate failed:", e);
		}
	}
}
//#endregion
export { e as EXTENSION_ID, te as activate, ne as deactivate };

//# sourceMappingURL=index.js.map