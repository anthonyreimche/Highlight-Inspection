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
function N(e, t) {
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
function P(e) {
	return {
		raw: !!e && w.library.isRawName(e.filename),
		rawExposureBias: e?.exif.rawExposureBias
	};
}
var F = null, I = [];
function L() {
	if (!F) throw Error("[highlight-inspection] viewStore() called before activate()");
	return F;
}
function R() {
	let e = w.stores.useDevelopStore.getState().photoId;
	return e ? w.stores.useCatalogStore.getState().photos.find((t) => t.id === e) : void 0;
}
var z = "null";
function B() {
	let { on: e, prefs: t } = L().getState(), n = e ? N(t, P(R())) : null, r = JSON.stringify(n);
	r !== z && (z = r, w.develop.setViewValues(n));
}
var V = 2e3, H = null, U = null;
function W(e) {
	if (typeof requestIdleCallback == "function") {
		let t = requestIdleCallback(e, { timeout: V });
		return () => cancelIdleCallback(t);
	}
	let t = setTimeout(e, V);
	return () => clearTimeout(t);
}
function G() {
	let e = w.stores.useDevelopStore.getState().photoId;
	!U && e && e !== H && J() && (U = W(() => {
		U = null;
		let e = w.stores.useDevelopStore.getState().photoId;
		e && J() && (H = e, L().getState().on || w.develop.prewarmStages());
	}));
}
function K() {
	z = "null", F = w.stores.create((e, t) => ({
		on: !1,
		prefs: x(w.settings),
		toggle: () => e({ on: !t().on })
	}));
	let e = F;
	I = [
		e.subscribe(B),
		w.settings.onChange(() => e.setState({ prefs: x(w.settings) })),
		w.stores.useDevelopStore.subscribe((t, n) => {
			t.sourceSize !== n.sourceSize && e.getState().on && B(), t.photoId !== n.photoId && (e.getState().on && B(), G());
		}),
		w.stores.useUIStore.subscribe((e, t) => {
			e.activeModule !== t.activeModule && G();
		}),
		w.stores.useCatalogStore.subscribe((t, n) => {
			t.photos !== n.photos && e.getState().on && B();
		})
	], G();
}
function q() {
	for (let e of I) e();
	I = [], U?.(), U = null, H = null, F?.getState().on && w.develop.setViewValues(null), F = null, z = "null";
}
function J() {
	return w.navigation.current() === "develop" && !!w.stores.useDevelopStore.getState().photoId;
}
//#endregion
//#region src/Toolbar.tsx
var Y = {
	all: "All channels, in colour",
	red: "The red channel, as grey",
	green: "The green channel, as grey",
	blue: "The blue channel, as grey"
}, X = 8;
function Z(e) {
	let { Button: t, Field: n, Row: r, SegmentedControl: i, Stack: a } = w.ui, o = L()((e) => e.prefs), s = w.i18n.useT(), l = Object.keys(_).map((e) => {
		let t = s(_[e]);
		return {
			value: e,
			label: e === "all" ? t : t.charAt(0),
			title: s(Y[e])
		};
	}), u = c.map((e) => ({
		value: String(e),
		label: s(b(e))
	}));
	return /* @__PURE__ */ C.createElement(a, { gap: 8 }, /* @__PURE__ */ C.createElement(r, { justify: "flex-end" }, /* @__PURE__ */ C.createElement(t, {
		variant: "ghost",
		size: "sm",
		"aria-label": s("Close"),
		title: s("Close"),
		onClick: e.onClose
	}, "✕")), /* @__PURE__ */ C.createElement(n, { label: s("Channel") }, /* @__PURE__ */ C.createElement(i, {
		value: o.channel,
		onChange: (e) => w.settings.set(h.channel, e),
		options: l
	})), /* @__PURE__ */ C.createElement(n, { label: s("Range") }, /* @__PURE__ */ C.createElement(i, {
		value: String(o.range),
		onChange: (e) => w.settings.set(h.range, e),
		options: u
	})));
}
function Q() {
	let e = L(), t = e((e) => e.on), r = e((e) => e.toggle), [i, a] = C.useState(!1), o = C.useCallback(() => a(!1), []), s = C.useRef(null), { StatusButton: c } = w.ui, { Popover: l } = w.components, u = w.keybindings.getBinding(n), d = w.i18n.useT();
	return /* @__PURE__ */ C.createElement("span", {
		ref: s,
		style: {
			display: "inline-flex",
			alignItems: "center",
			gap: X
		}
	}, /* @__PURE__ */ C.createElement(c, {
		pressed: t,
		onClick: r,
		"aria-label": d("Toggle highlight inspection"),
		title: u ? d("Highlight inspection ({combo}): the RAW's top stops, with the shadows dimmed", { combo: u }) : d("Highlight inspection: the RAW's top stops, with the shadows dimmed")
	}, d("Inspect")), /* @__PURE__ */ C.createElement(c, {
		expanded: i,
		onClick: () => a(!i),
		"aria-label": d("Highlight inspection options"),
		title: d("Highlight inspection options")
	}, "▾"), /* @__PURE__ */ C.createElement(l, {
		open: i,
		onClose: o,
		ariaLabel: d("Highlight inspection options"),
		anchor: s,
		placement: "top-end",
		width: 232
	}, /* @__PURE__ */ C.createElement(Z, { onClose: o })));
}
//#endregion
//#region src/index.tsx
var $ = null;
function ee(e) {
	T(e), K(), $ = e, e.registerProcessingStage(M()), e.registerSlot({
		id: r,
		slot: "develop-toolbar",
		component: Q
	}), e.registerKeybinding({
		id: n,
		label: "Highlight inspection",
		category: "Develop",
		defaultCombo: "Shift+H",
		handler: () => {
			J() && L().getState().toggle();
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
function te() {
	let e = $;
	if (e) {
		$ = null;
		try {
			q(), e.unregisterProcessingStage(t);
		} catch (e) {
			console.warn("[highlight-inspection] deactivate failed:", e);
		}
	}
}
//#endregion
export { e as EXTENSION_ID, ee as activate, te as deactivate };

//# sourceMappingURL=index.js.map