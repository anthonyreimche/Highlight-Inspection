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
], l = Math.log2(100), ee = .98, u = (e) => e <= .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4, te = [
	1,
	u(.2),
	u(.2)
], d = {
	A: .5323,
	B: 1.2015,
	C: .0293,
	D: -.4781,
	E: 1.9616,
	F: .2281,
	G: .0515
}, { A: ne, B: re, C: ie, D: ae, E: oe, F: se, G: ce } = d;
function f(e) {
	return typeof e == "number" && Number.isFinite(e) ? 2 ** -e : 1;
}
function p(e) {
	return l / e;
}
//#endregion
//#region src/prefs.ts
var m = {
	channel: "channel",
	range: "range",
	markClipped: "markClipped"
}, h = {
	channel: "all",
	range: 3,
	markClipped: !0
}, g = {
	all: "All",
	red: "Red",
	green: "Green",
	blue: "Blue"
}, le = (e) => typeof e == "string" && Object.hasOwn(g, e);
function _(e) {
	let t = typeof e == "string" && e.trim() !== "" ? Number(e) : e;
	return c.find((e) => e === t);
}
var v = (e) => `${e} stops`;
function y(e) {
	let t = e.get(m.channel, h.channel), n = e.get(m.range, String(h.range)), r = e.get(m.markClipped, h.markClipped);
	return {
		channel: le(t) ? t : h.channel,
		range: _(n) ?? h.range,
		markClipped: typeof r == "boolean" ? r : h.markClipped
	};
}
var b = [
	{
		key: m.channel,
		label: "Channel",
		hint: "Show all three colour channels, or one of them as grey.",
		type: "select",
		default: h.channel,
		options: Object.keys(g).map((e) => ({
			value: e,
			label: g[e]
		}))
	},
	{
		key: m.range,
		label: "Range",
		hint: "How many stops under white fill the display. Fewer stretch the brightest highlights further.",
		type: "select",
		default: String(h.range),
		options: c.map((e) => ({
			value: String(e),
			label: v(e)
		}))
	},
	{
		key: m.markClipped,
		label: "Mark clipped",
		hint: "Paint pixels whose channel reached white in red.",
		type: "boolean",
		default: h.markClipped
	}
], x, S;
function C(e) {
	S = e, x = e.react;
}
//#endregion
//#region src/glsl.ts
var w = -16384;
function T(e) {
	let t = e.toPrecision(10);
	if (/e/i.test(t)) {
		let [e, n] = t.split(/e/i);
		return `${e.includes(".") ? e : `${e}.0`}e${Number(n)}`;
	}
	return t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, ".0") : `${t}.0`;
}
var E = T, { A: D, B: O, C: k, D: A, E: j, F: M, G: N } = d, P = `vec3 hiUntone(vec3 y) {
  vec3 t = clamp(y, 0.0, 1.0);
  vec3 x = t;
  for (int i = 0; i < 6; i++) {
    vec3 n = ((${E(D)} * x + ${E(O)}) * x + ${E(k)}) * x;
    vec3 dn = (${E(3 * D)} * x + ${E(2 * O)}) * x + ${E(k)};
    vec3 q = ((${E(A)} * x + ${E(j)}) * x + ${E(M)}) * x + ${E(N)};
    vec3 dq = (${E(3 * A)} * x + ${E(2 * j)}) * x + ${E(M)};
    x = clamp(x - (n / q - t) * (q * q) / (dn * q - n * dq), 0.0, 1.0);
  }
  return x + max(y - 1.0, 0.0) + min(y, 0.0) * ${E(N / k)};
}`, F = `if (${a} > ${E(.5)} && (uIsFallbackPreview || !uSrcLinear)) {
  c = vec3(${E(w)});
} else if (uApplyBaseCurve) {
  c = hiUntone(c);
}`, I = (e) => `(${i}.x > ${E(3.5)} ? ${e}.b : ${i}.x > ${E(2.5)} ? ${e}.g : ${e}.r)`, L = [
	`if (${i}.x > ${E(.5)}) {`,
	"  vec3 hiSrc = stageResult;",
	`  if (hiSrc.g > ${E(w / 2)}) {`,
	`    vec3 hiScaled = hiSrc * ${i}.z;`,
	`    vec3 hiLit = pow(clamp(hiScaled, 0.0, 1.0), vec3(${i}.y));`,
	`    bool hiOne = ${i}.x > ${E(1.5)};`,
	`    vec3 hiOut = hiOne ? vec3${I("hiLit")} : hiLit;`,
	`    float hiTop = hiOne ? ${I("hiScaled")} : max(hiScaled.r, max(hiScaled.g, hiScaled.b));`,
	`    c = ${i}.w > ${E(.5)} && hiTop >= ${E(ee)} ? vec3(${te.map(E).join(", ")}) : hiOut;`,
	"  }",
	"}"
].join("\n");
function R(e = t) {
	return {
		id: e,
		name: "Highlight Inspection",
		phase: "output-encode",
		priority: 995,
		space: { encoding: "linear" },
		viewOnly: !0,
		presetScope: "per-image",
		glsl: L,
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
			glsl: F,
			helpers: P,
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
function z(e, t) {
	return {
		[s(i)]: [
			o[e.channel],
			p(e.range),
			1 / f(t.rawExposureBias),
			+!!e.markClipped
		],
		[s(a)]: +!!t.raw
	};
}
function B(e) {
	return {
		raw: !!e && S.library.isRawName(e.filename),
		rawExposureBias: e?.exif.rawExposureBias
	};
}
var V = null, H = [];
function U() {
	if (!V) throw Error("[highlight-inspection] viewStore() called before activate()");
	return V;
}
function W() {
	let e = S.stores.useDevelopStore.getState().photoId;
	return e ? S.stores.useCatalogStore.getState().photos.find((t) => t.id === e) : void 0;
}
var G = "null";
function K() {
	let { on: e, prefs: t } = U().getState(), n = e ? z(t, B(W())) : null, r = JSON.stringify(n);
	r !== G && (G = r, S.develop.setViewValues(n));
}
var q = 2e3, J = null, Y = null;
function ue(e) {
	if (typeof requestIdleCallback == "function") {
		let t = requestIdleCallback(e, { timeout: q });
		return () => cancelIdleCallback(t);
	}
	let t = setTimeout(e, q);
	return () => clearTimeout(t);
}
function X() {
	let e = S.stores.useDevelopStore.getState().photoId;
	!Y && e && e !== J && Z() && (Y = ue(() => {
		Y = null;
		let e = S.stores.useDevelopStore.getState().photoId;
		e && Z() && (J = e, U().getState().on || S.develop.prewarmStages());
	}));
}
function de() {
	G = "null", V = S.stores.create((e, t) => ({
		on: !1,
		prefs: y(S.settings),
		toggle: () => e({ on: !t().on })
	}));
	let e = V;
	H = [
		e.subscribe(K),
		S.settings.onChange(() => e.setState({ prefs: y(S.settings) })),
		S.stores.useDevelopStore.subscribe((t, n) => {
			t.sourceSize !== n.sourceSize && e.getState().on && K(), t.photoId !== n.photoId && (e.getState().on && K(), X());
		}),
		S.stores.useUIStore.subscribe((e, t) => {
			e.activeModule !== t.activeModule && X();
		}),
		S.stores.useCatalogStore.subscribe((t, n) => {
			t.photos !== n.photos && e.getState().on && K();
		})
	], X();
}
function fe() {
	for (let e of H) e();
	H = [], Y?.(), Y = null, J = null, V?.getState().on && S.develop.setViewValues(null), V = null, G = "null";
}
function Z() {
	return S.navigation.current() === "develop" && !!S.stores.useDevelopStore.getState().photoId;
}
//#endregion
//#region src/Toolbar.tsx
function Q(e) {
	let [t, n] = x.useState(!1), { tokens: r } = S.ui, i = e.pressed === !0 || e.expanded === !0 || t;
	return /* @__PURE__ */ x.createElement("button", {
		type: "button",
		onClick: e.onClick,
		onMouseEnter: () => n(!0),
		onMouseLeave: () => n(!1),
		title: e.title,
		"aria-label": e.label,
		"aria-pressed": e.pressed,
		"aria-expanded": e.expanded,
		style: {
			fontSize: 10,
			color: i ? r.textPrimary : r.textMuted
		}
	}, e.children);
}
var pe = Object.keys(g).map((e) => ({
	value: e,
	label: e === "all" ? g.all : g[e].charAt(0),
	title: e === "all" ? "All channels, in colour" : `The ${g[e].toLowerCase()} channel, as grey`
})), me = c.map((e) => ({
	value: String(e),
	label: v(e)
}));
function he(e) {
	let { Field: t, SegmentedControl: n, Stack: r, tokens: i } = S.ui, a = U()((e) => e.prefs), o = x.useRef(null), { onClose: s } = e;
	return x.useEffect(() => {
		let e = (e) => {
			let t = o.current?.parentElement;
			t && e.target instanceof Node && !t.contains(e.target) && s();
		};
		document.addEventListener("pointerdown", e, !0);
		let t = S.ui.onEscape(s);
		return () => {
			document.removeEventListener("pointerdown", e, !0), t();
		};
	}, [s]), /* @__PURE__ */ x.createElement("div", {
		ref: o,
		role: "dialog",
		"aria-label": "Highlight inspection options",
		style: {
			position: "absolute",
			bottom: "calc(100% + 8px)",
			right: 0,
			width: 232,
			zIndex: 60,
			padding: 10,
			borderRadius: 6,
			border: `1px solid ${i.border}`,
			background: i.surface2,
			color: i.textPrimary,
			boxShadow: "0 6px 20px rgba(0, 0, 0, 0.35)"
		}
	}, /* @__PURE__ */ x.createElement(r, { gap: 8 }, /* @__PURE__ */ x.createElement(t, { label: "Channel" }, /* @__PURE__ */ x.createElement(n, {
		value: a.channel,
		onChange: (e) => S.settings.set(m.channel, e),
		options: pe
	})), /* @__PURE__ */ x.createElement(t, { label: "Range" }, /* @__PURE__ */ x.createElement(n, {
		value: String(a.range),
		onChange: (e) => S.settings.set(m.range, e),
		options: me
	}))));
}
function ge() {
	let e = U(), t = e((e) => e.on), r = e((e) => e.toggle), [i, a] = x.useState(!1), o = x.useCallback(() => a(!1), []), s = S.keybindings.getBinding(n);
	return /* @__PURE__ */ x.createElement("span", { style: {
		position: "relative",
		display: "inline-flex",
		alignItems: "center",
		gap: 3
	} }, /* @__PURE__ */ x.createElement(Q, {
		pressed: t,
		onClick: r,
		label: "Toggle highlight inspection",
		title: `Highlight inspection${s ? ` (${s})` : ""}: the RAW's top stops, with the shadows dimmed`
	}, "Inspect"), /* @__PURE__ */ x.createElement(Q, {
		expanded: i,
		onClick: () => a(!i),
		label: "Highlight inspection options",
		title: "Highlight inspection options"
	}, "▾"), i && /* @__PURE__ */ x.createElement(he, { onClose: o }));
}
//#endregion
//#region src/index.tsx
var $ = null;
function _e(e) {
	C(e), de(), $ = e, e.registerProcessingStage(R()), e.registerSlot({
		id: r,
		slot: "develop-toolbar",
		component: ge
	}), e.registerKeybinding({
		id: n,
		label: "Highlight inspection",
		category: "Develop",
		defaultCombo: "Shift+H",
		handler: () => {
			Z() && U().getState().toggle();
		}
	}), e.registerSettings({
		title: "Highlight Inspection",
		fields: b,
		keywords: [
			"highlights",
			"clipping",
			"overexposure",
			"channels"
		]
	});
}
function ve() {
	let e = $;
	if (e) {
		$ = null;
		try {
			fe(), e.unregisterProcessingStage(t);
		} catch (e) {
			console.warn("[highlight-inspection] deactivate failed:", e);
		}
	}
}
//#endregion
export { e as EXTENSION_ID, _e as activate, ve as deactivate };

//# sourceMappingURL=index.js.map