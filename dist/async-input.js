// Name: Async Input
// ID: kubohiroyaasyncinput
// Description: Bind keyboard and current-sprite pointer input to Temporary Variables runtime variables.
// By: Hiroya Kubo
// License: MPL-2.0
// Version: 0.16.3
// Package: @kubohiroya/turbowarp-async-input
// Repository: https://github.com/kubohiroya/turbowarp-async-input

(function (Scratch) {
  'use strict';

//#region src/config.ts
var extensionConfig = {
	id: "kubohiroyaasyncinput",
	slug: "async-input",
	name: "Async Input",
	description: "Bind keyboard and current-sprite pointer input to Temporary Variables runtime variables.",
	author: "Hiroya Kubo",
	license: "MPL-2.0",
	unsandboxed: true,
	docsURI: "https://kubohiroya.github.io/turbowarp-async-input/",
	color1: "#2f9d8f",
	color2: "#247c72",
	color3: "#185b54",
	blockIconURI: `data:image/svg+xml,${encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 48 48\"><rect x=\"7\" y=\"13\" width=\"22\" height=\"18\" rx=\"4\" fill=\"#E6533C\"/><g fill=\"#fff\"><rect x=\"12\" y=\"18\" width=\"4\" height=\"4\" rx=\"1\"/><rect x=\"20\" y=\"18\" width=\"4\" height=\"4\" rx=\"1\"/><rect x=\"12\" y=\"25\" width=\"12\" height=\"3\" rx=\"1.5\"/></g><path d=\"M30 25l11 11-5 1 3 5-3 2-3-5-3 4z\" fill=\"#FFAB19\"/></svg>")}`
};
//#endregion
//#region src/key-menus.ts
var codes = [
	...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => "Key" + letter),
	...Array.from("0123456789", (n) => "Digit" + n),
	...Array.from("0123456789", (n) => "Numpad" + n)
];
var special = [
	"Space",
	"Enter",
	"NumpadEnter",
	"ArrowLeft",
	"ArrowRight",
	"ArrowUp",
	"ArrowDown",
	"Backspace",
	"Escape",
	"ShiftLeft",
	"ShiftRight"
];
var japanese = [
	"スペース",
	"エンター",
	"テンキーのエンター",
	"左矢印",
	"右矢印",
	"上矢印",
	"下矢印",
	"後退",
	"エスケープ",
	"左シフト",
	"右シフト"
];
var english = [
	"Space",
	"Enter",
	"Numpad Enter",
	"Left arrow",
	"Right arrow",
	"Up arrow",
	"Down arrow",
	"Backspace",
	"Escape",
	"Left Shift",
	"Right Shift"
];
function keyMenus(ja) {
	const labels = [...codes.map((code) => code.startsWith("Key") ? code.slice(3) : (code.startsWith("Digit") ? ja ? "数字 " : "Digit " : ja ? "テンキー " : "Numpad ") + code.slice(-1)), ...ja ? japanese : english];
	const items = [...codes, ...special].map((value, i) => ({
		text: labels[i] + " (" + value + ")",
		value
	}));
	return {
		keys: {
			acceptReporters: true,
			items
		},
		fixedKeys: {
			acceptReporters: false,
			items
		},
		edges: {
			acceptReporters: false,
			items: [{
				text: ja ? "押した" : "pressed",
				value: "down"
			}, {
				text: ja ? "離した" : "released",
				value: "up"
			}]
		},
		events: {
			acceptReporters: true,
			items: "eventMenu"
		},
		results: {
			acceptReporters: false,
			items: [
				"accepted",
				"full",
				"unavailable"
			].map((value, i) => ({
				value,
				text: ja ? [
					"受理",
					"満杯",
					"利用不可"
				][i] : value
			}))
		}
	};
}
//#endregion
//#region node_modules/.pnpm/@kubohiroya+turbowarp-runtime-adapter@0.8.0/node_modules/@kubohiroya/turbowarp-runtime-adapter/dist/extension.js
var isJapanese = ({ translate }) => /^ja(?:-|$)/i.test(translate?.language ?? "");
/** The opcode that a block has in a project, also in a bundle that renames it. */
var projectOpcode = ({ extensions }, id, opcode) => extensions.projectOpcode?.(opcode) ?? `${id}_${opcode}`;
//#endregion
//#region node_modules/.pnpm/@kubohiroya+turbowarp-runtime-adapter@0.8.0/node_modules/@kubohiroya/turbowarp-runtime-adapter/dist/ports.js
/**
* How an extension uses the symbols of Named Values and the functions of Named Functions. Those two decide who may use
* what; nothing here repeats their rules. Ports are looked up at each use, so the order of loading does not matter.
*/
var SYMBOLS_PORT = Symbol.for("@kubohiroya/turbowarp-named-values/symbols/v1");
/** Undefined without Named Values. */
var symbolsOf = (runtime) => runtime && Reflect.get(runtime, SYMBOLS_PORT);
/** The events that the sprite in the editor can use, for a dynamic menu. Never empty, as ScratchBlocks needs an item. */
function eventMenu(scratch) {
	const { vm } = scratch;
	const runtime = vm?.runtime;
	const target = vm?.editingTarget ?? runtime?.getEditingTarget?.();
	const items = target && symbolsOf(runtime)?.menuItems?.(target.id, "event");
	return items?.length ? items : [{
		text: isJapanese(scratch) ? "イベントなし" : "(no events)",
		value: ""
	}];
}
/**
* Registers the menus of events once with each Named Values that turns up. Call the returned function whenever the
* blocks may be shown; it gives the port. The editor then offers to make an event from those menus.
*/
function eventMenus(menus, onProvider) {
	let known;
	return (runtime) => {
		const port = symbolsOf(runtime);
		if (port !== known) {
			known = port;
			onProvider?.(port);
			for (const menu of menus) port?.registerMenu?.({
				...menu,
				use: "event"
			});
		}
		return port;
	};
}
//#endregion
//#region src/stage-keys.ts
var supported = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Enter|NumpadEnter|Arrow(?:Left|Right|Up|Down)|Backspace|Escape|Shift(?:Left|Right))$/;
var slot = Symbol.for("@kubohiroya/turbowarp-async-input/stage-keys/v1");
/** The standalone extension and the host composition bundle have separate module scopes. */
function stagePort(runtime) {
	let port = Reflect.get(runtime, slot);
	if (!port) {
		port = {};
		Object.defineProperty(runtime, slot, {
			value: port,
			configurable: true
		});
	}
	return port;
}
//#endregion
//#region \0@oxc-project+runtime@0.154.0/helpers/esm/typeof.js
function _typeof(o) {
	"@babel/helpers - typeof";
	return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
		return typeof o;
	} : function(o) {
		return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
	}, _typeof(o);
}
//#endregion
//#region \0@oxc-project+runtime@0.154.0/helpers/esm/toPrimitive.js
function toPrimitive(t, r) {
	if ("object" != _typeof(t) || !t) return t;
	var e = t[Symbol.toPrimitive];
	if (void 0 !== e) {
		var i = e.call(t, r || "default");
		if ("object" != _typeof(i)) return i;
		throw new TypeError("@@toPrimitive must return a primitive value.");
	}
	return ("string" === r ? String : Number)(t);
}
//#endregion
//#region \0@oxc-project+runtime@0.154.0/helpers/esm/toPropertyKey.js
function toPropertyKey(t) {
	var i = toPrimitive(t, "string");
	return "symbol" == _typeof(i) ? i : i + "";
}
//#endregion
//#region \0@oxc-project+runtime@0.154.0/helpers/esm/defineProperty.js
function _defineProperty(e, r, t) {
	return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
		value: t,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[r] = t, e;
}
//#endregion
//#region src/key-blocks.ts
var events = Symbol.for("@kubohiroya/turbowarp-events/events/v1");
var PhysicalKeyBlocks = class {
	resumeKeys() {
		this.port.resume?.();
	}
	constructor(enabled) {
		_defineProperty(this, "host", Scratch.vm.runtime);
		_defineProperty(this, "port", stagePort(this.host));
		_defineProperty(this, "opcode", projectOpcode(Scratch, extensionConfig.id, "whenKey"));
		_defineProperty(this, "registerEventMenu", eventMenus([{
			opcode: projectOpcode(Scratch, extensionConfig.id, "menu_events"),
			field: "events"
		}]));
		_defineProperty(this, "inputs", /* @__PURE__ */ new WeakMap());
		_defineProperty(this, "reasons", /* @__PURE__ */ new WeakMap());
		_defineProperty(this, "receipts", /* @__PURE__ */ new WeakMap());
		_defineProperty(this, "bindings", /* @__PURE__ */ new Map());
		_defineProperty(this, "dispatchKey", (change) => {
			const { type, code } = change;
			for (const thread of this.host.startHats(this.opcode, {
				CODE: code,
				EDGE: type
			}) ?? []) if (thread && typeof thread === "object") this.inputs.set(thread, change);
			const owners = this.bindings.get(type + code);
			if (!owners) return;
			for (const [target, binding] of [...owners]) {
				if (owners.get(target) !== binding) continue;
				try {
					this.receipts.set(target, binding.port.tryEmit(binding.source, { ...change }));
				} catch {
					this.receipts.set(target, {
						accepted: 0,
						full: 0,
						unavailable: 1
					});
				}
			}
		});
		if (enabled) this.port.listener = this.dispatchKey;
	}
	clearAssignments(target) {
		for (const [key, owners] of this.bindings) {
			for (const [owner, binding] of owners) if (!target || target === owner) {
				owners.delete(owner);
				binding.release();
			}
			if (!owners.size) this.bindings.delete(key);
		}
		if (target) this.receipts.delete(target);
	}
	resetKeys(dispose = false) {
		this.clearAssignments();
		this.inputs = /* @__PURE__ */ new WeakMap();
		this.reasons = /* @__PURE__ */ new WeakMap();
		this.receipts = /* @__PURE__ */ new WeakMap();
		if (this.port.listener !== this.dispatchKey) return;
		this.port.keys?.reset("stop");
		if (dispose) {
			this.port.keys?.dispose();
			delete this.port.keys;
		}
	}
	reason({ thread }, code = "") {
		if (thread) this.reasons.set(thread, code);
	}
	keys(util, ...codes) {
		const keys = this.port.keys;
		if (!keys?.available()) return this.reason(util, "UNAVAILABLE");
		if (!codes.every((code) => supported.test(code))) return this.reason(util, "UNKNOWN_CODE");
		this.reason(util);
		return keys;
	}
	keyAvailable() {
		return this.port.keys?.available() ?? false;
	}
	keyAccepted(_, util) {
		return this.keys(util)?.acceptsInput() ?? false;
	}
	keyDown({ CODE }, util) {
		return this.keys(util, String(CODE))?.isDown(String(CODE)) ?? false;
	}
	keyChord({ CODE, SECOND }, util) {
		const pair = [String(CODE), String(SECOND)];
		return this.keys(util, ...pair)?.allDown(pair) ?? false;
	}
	keySeconds({ CODE }, util) {
		return (this.keys(util, String(CODE))?.heldMs(String(CODE)) ?? 0) / 1e3;
	}
	keyReason(_, { thread }) {
		return thread ? this.reasons.get(thread) ?? "" : "";
	}
	inputCode(_, { thread }) {
		return thread && this.inputs.get(thread)?.code || "";
	}
	inputSeconds(_, { thread }) {
		return thread ? (this.inputs.get(thread)?.heldMs ?? 0) / 1e3 : 0;
	}
	inputShift(_, { thread }) {
		return thread && this.inputs.get(thread)?.shift || false;
	}
	keyDelivery({ RESULT }, { target }) {
		if (RESULT !== "accepted" && RESULT !== "full" && RESULT !== "unavailable") return 0;
		return this.receipts.get(target)?.[RESULT] ?? 0;
	}
	eventMenu() {
		this.registerEventMenu(this.host);
		return eventMenu(Scratch);
	}
	assignKey({ CODE, EDGE, EVENT }, util) {
		if (!this.keys(util, String(CODE))) return;
		if (EDGE !== "down" && EDGE !== "up") return this.reason(util, "UNKNOWN_EDGE");
		const { target } = util;
		const service = Reflect.get(this.host, events);
		const port = service?.version === 1 && service.forTarget?.(target);
		if (!port?.bind || !port.tryEmit) return this.reason(util, "UNAVAILABLE");
		const source = {};
		const result = port.bind(source, EVENT);
		if (!result.ok) return this.reason(util, result.code);
		const key = EDGE + String(CODE);
		const owners = this.bindings.get(key) ?? /* @__PURE__ */ new Map();
		owners.get(target)?.release();
		owners.set(target, {
			source,
			port,
			release: result.value
		});
		this.bindings.set(key, owners);
	}
	unassignKey({ CODE, EDGE }, util) {
		if (!supported.test(String(CODE))) return this.reason(util, "UNKNOWN_CODE");
		if (EDGE !== "down" && EDGE !== "up") return this.reason(util, "UNKNOWN_EDGE");
		const key = EDGE + String(CODE);
		const owners = this.bindings.get(key);
		owners?.get(util.target)?.release();
		owners?.delete(util.target);
		if (!owners?.size) this.bindings.delete(key);
		this.reason(util);
	}
};
var block_definitions_default = {
	extensionName: "Async Input",
	blocks: [
		{
			"opcode": "listenForKey",
			"blockType": "COMMAND",
			"text": "listen for key [KEY_ID] set runtime var [RUNTIME_VAR] to [VALUE]",
			"description": "Registers or replaces a target-owned key binding.",
			"featureFlag": "asyncInput",
			"arguments": {
				"KEY_ID": {
					"type": "STRING",
					"defaultValue": "KeyA"
				},
				"RUNTIME_VAR": {
					"type": "STRING",
					"defaultValue": "input"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "pressed"
				}
			}
		},
		{
			"opcode": "listenForKeyAndBroadcast",
			"blockType": "COMMAND",
			"text": "listen for key [KEY_ID] set runtime var [RUNTIME_VAR] to [VALUE] and broadcast [MESSAGE]",
			"description": "Registers or replaces a target-owned key binding that broadcasts after updating the runtime variable.",
			"featureFlag": "asyncInput",
			"arguments": {
				"KEY_ID": {
					"type": "STRING",
					"defaultValue": "KeyA"
				},
				"RUNTIME_VAR": {
					"type": "STRING",
					"defaultValue": "input"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "pressed"
				},
				"MESSAGE": {
					"type": "STRING",
					"defaultValue": "message1"
				}
			}
		},
		{
			"opcode": "stopListeningForKey",
			"blockType": "COMMAND",
			"text": "stop listening for key [KEY_ID] for this target",
			"description": "Removes this target's binding for one physical key code.",
			"featureFlag": "asyncInput",
			"arguments": { "KEY_ID": {
				"type": "STRING",
				"defaultValue": "KeyA"
			} }
		},
		{
			"opcode": "stopAllKeyListeners",
			"blockType": "COMMAND",
			"text": "stop all key listeners registered by this target",
			"description": "Removes every key binding owned by the current target.",
			"featureFlag": "asyncInput",
			"arguments": {}
		},
		{
			"opcode": "listenForTouch",
			"blockType": "COMMAND",
			"text": "listen for touch on this sprite set runtime var [RUNTIME_VAR] to [VALUE]",
			"description": "Registers or replaces the current sprite or clone's pointer binding.",
			"featureFlag": "asyncInput",
			"arguments": {
				"RUNTIME_VAR": {
					"type": "STRING",
					"defaultValue": "input"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "pressed"
				}
			}
		},
		{
			"opcode": "listenForTouchAndBroadcast",
			"blockType": "COMMAND",
			"text": "listen for touch on this sprite set runtime var [RUNTIME_VAR] to [VALUE] and broadcast [MESSAGE]",
			"description": "Registers or replaces the current sprite or clone's pointer binding that broadcasts after updating the runtime variable.",
			"featureFlag": "asyncInput",
			"arguments": {
				"RUNTIME_VAR": {
					"type": "STRING",
					"defaultValue": "input"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "pressed"
				},
				"MESSAGE": {
					"type": "STRING",
					"defaultValue": "message1"
				}
			}
		},
		{
			"opcode": "stopListeningForTouch",
			"blockType": "COMMAND",
			"text": "stop listening for touch on this sprite",
			"description": "Removes the current target's pointer binding.",
			"featureFlag": "asyncInput",
			"arguments": {}
		},
		{
			"opcode": "listenForPose",
			"blockType": "COMMAND",
			"text": "listen for accumulated pose [POSE_NAME] set runtime var [RUNTIME_VAR] to [VALUE]",
			"description": "Registers or replaces a target-owned accumulated pose binding.",
			"featureFlag": "poseInput",
			"arguments": {
				"POSE_NAME": {
					"type": "STRING",
					"defaultValue": "jump"
				},
				"RUNTIME_VAR": {
					"type": "STRING",
					"defaultValue": "input"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "detected"
				}
			}
		},
		{
			"opcode": "stopListeningForPose",
			"blockType": "COMMAND",
			"text": "stop listening for accumulated pose [POSE_NAME] for this target",
			"description": "Removes this target's binding for one accumulated pose name.",
			"featureFlag": "poseInput",
			"arguments": { "POSE_NAME": {
				"type": "STRING",
				"defaultValue": "jump"
			} }
		},
		{
			"opcode": "stopAllPoseListeners",
			"blockType": "COMMAND",
			"text": "stop all pose listeners registered by this target",
			"description": "Removes every accumulated pose binding owned by the current target.",
			"featureFlag": "poseInput",
			"arguments": {}
		},
		{
			"opcode": "stopAllInputListeners",
			"blockType": "COMMAND",
			"text": "stop all input listeners registered by this target",
			"description": "Removes every key, pointer, and accumulated pose binding owned by the current target.",
			"featureFlag": "asyncInput",
			"arguments": {}
		},
		{
			"opcode": "keyAvailable",
			"blockType": "BOOLEAN",
			"text": "physical keys available?",
			"ja": "物理キー入力に対応している",
			"arguments": {}
		},
		{
			"opcode": "keyAccepted",
			"blockType": "BOOLEAN",
			"text": "stage accepts keys now?",
			"ja": "今ステージでキー操作を受け付ける",
			"arguments": {}
		},
		{
			"opcode": "keyDown",
			"blockType": "BOOLEAN",
			"text": "physical key [CODE] pressed?",
			"ja": "物理キー [CODE] が押されている",
			"arguments": { "CODE": {
				"type": "STRING",
				"menu": "keys",
				"defaultValue": "Space"
			} }
		},
		{
			"opcode": "keyChord",
			"blockType": "BOOLEAN",
			"text": "physical keys [CODE] and [SECOND] pressed?",
			"ja": "物理キー [CODE] と [SECOND] が両方押されている",
			"arguments": {
				"CODE": {
					"type": "STRING",
					"menu": "keys",
					"defaultValue": "ShiftLeft"
				},
				"SECOND": {
					"type": "STRING",
					"menu": "keys",
					"defaultValue": "KeyA"
				}
			}
		},
		{
			"opcode": "keySeconds",
			"blockType": "REPORTER",
			"text": "seconds holding physical key [CODE]",
			"ja": "物理キー [CODE] を押し続けている秒数",
			"arguments": { "CODE": {
				"type": "STRING",
				"menu": "keys",
				"defaultValue": "Space"
			} }
		},
		{
			"opcode": "whenKey",
			"blockType": "EVENT",
			"text": "when physical key [CODE] is [EDGE]",
			"ja": "物理キー [CODE] を [EDGE] とき",
			"arguments": {
				"CODE": {
					"type": "STRING",
					"menu": "fixedKeys",
					"defaultValue": "Space"
				},
				"EDGE": {
					"type": "STRING",
					"menu": "edges",
					"defaultValue": "down"
				}
			}
		},
		{
			"opcode": "inputCode",
			"blockType": "REPORTER",
			"text": "this input key code",
			"ja": "この入力のキーコード",
			"arguments": {}
		},
		{
			"opcode": "inputSeconds",
			"blockType": "REPORTER",
			"text": "seconds held for this input",
			"ja": "この入力で押していた秒数",
			"arguments": {}
		},
		{
			"opcode": "inputShift",
			"blockType": "BOOLEAN",
			"text": "Shift pressed for this input?",
			"ja": "この入力で Shift が押されていた",
			"arguments": {}
		},
		{
			"opcode": "assignKey",
			"blockType": "COMMAND",
			"text": "on physical key [CODE] [EDGE] send event [EVENT]",
			"ja": "物理キー [CODE] を [EDGE] ときイベント [EVENT] を送る",
			"arguments": {
				"CODE": {
					"type": "STRING",
					"menu": "keys",
					"defaultValue": "Space"
				},
				"EDGE": {
					"type": "STRING",
					"menu": "edges",
					"defaultValue": "down"
				},
				"EVENT": {
					"type": "STRING",
					"menu": "events",
					"defaultValue": ""
				}
			}
		},
		{
			"opcode": "unassignKey",
			"blockType": "COMMAND",
			"text": "clear physical key [CODE] [EDGE] assignment",
			"ja": "物理キー [CODE] を [EDGE] ときの割り当てを解除する",
			"arguments": {
				"CODE": {
					"type": "STRING",
					"menu": "keys",
					"defaultValue": "Space"
				},
				"EDGE": {
					"type": "STRING",
					"menu": "edges",
					"defaultValue": "down"
				}
			}
		},
		{
			"opcode": "keyReason",
			"blockType": "REPORTER",
			"text": "last physical key error",
			"ja": "直前の物理キー操作の理由",
			"arguments": {}
		},
		{
			"opcode": "keyDelivery",
			"blockType": "REPORTER",
			"text": "last key event [RESULT] count",
			"ja": "直前のキーイベントの [RESULT] 件数",
			"arguments": { "RESULT": {
				"type": "STRING",
				"menu": "results",
				"defaultValue": "full"
			} }
		}
	]
};
//#endregion
//#region config/feature-flags.ts
var FEATURE_FLAGS = {
	asyncInput: true,
	poseInput: false
};
//#endregion
//#region src/runtime-variables.ts
function requireRuntimeVariables(runtime) {
	const extension = runtime.ext_lmsTempVars2;
	if (!extension || typeof extension.setRuntimeVariable !== "function" || typeof extension.getRuntimeVariable !== "function" || typeof extension.runtimeVariableExists !== "function") throw new Error("Temporary Variables (lmsTempVars2) must be loaded before using Async Input.");
	return extension;
}
function readRuntimeVariable(extension, name) {
	return extension.runtimeVariableExists({ VAR: name }) ? extension.getRuntimeVariable({ VAR: name }) : void 0;
}
function writeRuntimeVariable(extension, name, value) {
	extension.setRuntimeVariable({
		VAR: name,
		STRING: value
	});
}
//#endregion
//#region src/extension.ts
var EXTENSION_ID = extensionConfig.id;
var DOCS_URI = extensionConfig.docsURI;
var ACCUMULATED_POSE_CHANGED_EVENT = "TM_ACCUMULATED_POSE_CHANGED";
var BLOCK_ICON_URI = extensionConfig.blockIconURI;
var ARITHMETIC_OPERATORS = /* @__PURE__ */ new Set([
	"+",
	"-",
	"*",
	"/"
]);
var POSE_CHANGE_REASONS = /* @__PURE__ */ new Set([
	"prediction",
	"reset",
	"stop"
]);
var blockDefinitions = block_definitions_default.blocks;
var internalBlockDefinitions = [{
	opcode: "listenForActorTouchAndBroadcast",
	blockType: "COMMAND",
	text: "listen for touch on actor [ACTOR] set runtime var [RUNTIME_VAR] to [VALUE] and broadcast [MESSAGE]",
	description: "Registers or replaces a pointer binding for a named kamishibai actor.",
	featureFlag: "asyncInput",
	arguments: {
		ACTOR: {
			type: "STRING",
			defaultValue: "Actor1"
		},
		RUNTIME_VAR: {
			type: "STRING",
			defaultValue: "input"
		},
		VALUE: {
			type: "STRING",
			defaultValue: "pressed"
		},
		MESSAGE: {
			type: "STRING",
			defaultValue: "message1"
		}
	}
}];
function normalizeName(value) {
	return String(value ?? "").trim();
}
function isArithmeticOperator(value) {
	return ARITHMETIC_OPERATORS.has(value);
}
function parseRuntimeBinding(runtimeVariable, value) {
	const operator = value[0];
	if (!operator || !isArithmeticOperator(operator)) return {
		kind: "set",
		runtimeVariable,
		value
	};
	const operandText = value.slice(1).trim();
	if (!operandText) throw new Error(`Runtime input arithmetic value ${JSON.stringify(value)} requires a numeric operand.`);
	const operand = Number(operandText);
	if (!Number.isFinite(operand)) throw new Error(`Runtime input arithmetic value ${JSON.stringify(value)} must contain a finite numeric operand.`);
	return {
		kind: "arithmetic",
		runtimeVariable,
		operator,
		operand
	};
}
function ownsShortcut(target) {
	if (isEditableTarget(target)) return true;
	return !!target?.matches?.("button, a[href], dialog, [role=\"button\"], [role=\"dialog\"], [role=\"textbox\"], [role=\"menuitem\"]");
}
function isEditableTarget(target) {
	if (!target || typeof target !== "object") return false;
	const element = target;
	const tagName = typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";
	return tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || element.isContentEditable === true;
}
function isAccumulatedPoseChangedEventV1(payload) {
	if (!payload || typeof payload !== "object") return false;
	const event = payload;
	return event.version === 1 && typeof event.poseName === "string" && typeof event.previousPoseName === "string" && event.poseName !== event.previousPoseName && typeof event.score === "number" && Number.isFinite(event.score) && typeof event.reason === "string" && POSE_CHANGE_REASONS.has(event.reason) && typeof event.timestamp === "number" && Number.isFinite(event.timestamp);
}
var AsyncInputExtension = class extends PhysicalKeyBlocks {
	constructor(featureFlags = FEATURE_FLAGS) {
		super(featureFlags.asyncInput);
		_defineProperty(this, "featureFlags", void 0);
		_defineProperty(this, "runtime", Scratch.vm.runtime);
		_defineProperty(this, "keyBindings", /* @__PURE__ */ new Map());
		_defineProperty(this, "touchBindings", /* @__PURE__ */ new Map());
		_defineProperty(this, "poseBindings", /* @__PURE__ */ new Map());
		_defineProperty(this, "keyListenerAttached", false);
		_defineProperty(this, "pointerListenerAttached", false);
		_defineProperty(this, "poseListenerAttached", false);
		_defineProperty(this, "runtimeListenersAttached", false);
		_defineProperty(this, "runtimeDependencyFailureReported", false);
		_defineProperty(this, "disposed", false);
		_defineProperty(this, "handleKeyDown", (event) => {
			if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
			if ((event.composedPath?.() ?? [event.target]).some(ownsShortcut)) return;
			const bindings = [...this.keyBindings.get(event.code)?.values() ?? []];
			for (const binding of bindings) if (!this.writeFromBackgroundEvent(binding)) break;
		});
		_defineProperty(this, "handlePointerDown", (event) => {
			if (event.button !== 0) return;
			const rectangle = this.runtime.renderer.canvas.getBoundingClientRect();
			const x = event.clientX - rectangle.left;
			const y = event.clientY - rectangle.top;
			if (x <= 0 || y <= 0 || x >= rectangle.width || y >= rectangle.height) return;
			const drawableId = this.runtime.renderer.pick(x, y);
			const target = this.runtime.targets.find((candidate) => !candidate.isStage && candidate.drawableID === drawableId);
			if (!target) return;
			const binding = this.touchBindings.get(target.id);
			if (binding) this.writeFromBackgroundEvent(binding);
		});
		_defineProperty(this, "handleAccumulatedPoseChanged", (payload) => {
			if (!isAccumulatedPoseChangedEventV1(payload) || !payload.poseName) return;
			const bindings = [...this.poseBindings.get(payload.poseName)?.values() ?? []];
			for (const binding of bindings) if (!this.writeFromBackgroundEvent(binding)) break;
		});
		_defineProperty(this, "handleProjectBoundary", () => {
			this.resetKeys();
			this.stopAllBindings();
		});
		_defineProperty(this, "handleTargetRemoved", (target) => {
			if (target) {
				this.clearAssignments(target);
				this.removeAllBindingsForTarget(target.id);
			}
		});
		_defineProperty(this, "handleLoaded", () => {
			this.disposed = false;
			this.registerRuntimeListeners();
			this.handleProjectBoundary();
			this.resumeKeys();
		});
		_defineProperty(this, "handleRuntimeDisposed", () => {
			this.disposed = true;
			this.resetKeys(true);
			this.stopAllBindings();
			this.unregisterRuntimeListeners();
		});
		this.featureFlags = featureFlags;
		this.runtime.on("PROJECT_LOADED", this.handleLoaded);
		this.registerRuntimeListeners();
	}
	getInfo() {
		const ja = /^ja(?:-|$)/i.test(Scratch.translate.language ?? "");
		if (this.featureFlags.asyncInput) this.registerEventMenu(this.runtime);
		return {
			id: EXTENSION_ID,
			name: Scratch.translate(block_definitions_default.extensionName),
			docsURI: DOCS_URI,
			blockIconURI: BLOCK_ICON_URI,
			color1: extensionConfig.color1,
			color2: extensionConfig.color2,
			color3: extensionConfig.color3,
			menus: this.featureFlags.asyncInput ? keyMenus(ja) : {},
			blocks: [...blockDefinitions, ...internalBlockDefinitions].filter((block) => this.featureFlags.asyncInput && (!block.featureFlag || this.featureFlags[block.featureFlag])).map((block) => ({
				opcode: block.opcode,
				blockType: Scratch.BlockType[block.blockType],
				text: ja && block.ja ? block.ja : Scratch.translate(block.text),
				...block.blockType === "EVENT" && {
					isEdgeActivated: false,
					shouldRestartExistingThreads: false
				},
				...[
					"inputCode",
					"inputSeconds",
					"inputShift",
					"keyReason",
					"keyDelivery"
				].includes(block.opcode) && { disableMonitor: true },
				arguments: Object.fromEntries(Object.entries(block.arguments).map(([name, argument]) => [name, {
					...argument,
					type: Scratch.ArgumentType[argument.type],
					defaultValue: argument.defaultValue
				}]))
			}))
		};
	}
	listenForKey(args, util) {
		this.registerKeyBinding(args, util, false);
	}
	listenForKeyAndBroadcast(args, util) {
		this.registerKeyBinding(args, util, true);
	}
	registerKeyBinding(args, util, shouldBroadcast) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		const keyId = normalizeName(args.KEY_ID);
		const runtimeVariable = normalizeName(args.RUNTIME_VAR);
		const value = String(args.VALUE ?? "");
		const broadcastMessage = shouldBroadcast ? normalizeName(args.MESSAGE) : null;
		if (!keyId) throw new Error("KEY_ID must be specified.");
		if (!runtimeVariable) throw new Error("RUNTIME_VAR must be specified.");
		if (shouldBroadcast && !broadcastMessage) throw new Error("MESSAGE must be specified.");
		requireRuntimeVariables(this.runtime);
		const binding = {
			ownerTargetId: owner.id,
			broadcastMessage,
			...parseRuntimeBinding(runtimeVariable, value)
		};
		const bindingsForKey = this.keyBindings.get(keyId) ?? /* @__PURE__ */ new Map();
		bindingsForKey.set(owner.id, binding);
		this.keyBindings.set(keyId, bindingsForKey);
		this.runtimeDependencyFailureReported = false;
		this.attachKeyListenerIfNeeded();
	}
	stopListeningForKey(args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		const keyId = normalizeName(args.KEY_ID);
		if (!keyId) throw new Error("KEY_ID must be specified.");
		this.removeKeyBinding(owner.id, keyId);
	}
	stopAllKeyListeners(_args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		this.removeAllKeyBindingsForTarget(owner.id);
	}
	listenForTouch(args, util) {
		this.registerTouchBinding(args, util, false);
	}
	listenForTouchAndBroadcast(args, util) {
		this.registerTouchBinding(args, util, true);
	}
	listenForActorTouchAndBroadcast(args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		const target = this.resolveActorTarget(args.ACTOR);
		this.registerTouchBindingForTarget(args, owner, target, true);
	}
	registerTouchBinding(args, util, shouldBroadcast) {
		this.requireActiveRuntime();
		const owner = this.requireSpriteTarget(util);
		this.registerTouchBindingForTarget(args, owner, owner, shouldBroadcast);
	}
	registerTouchBindingForTarget(args, owner, target, shouldBroadcast) {
		const runtimeVariable = normalizeName(args.RUNTIME_VAR);
		const value = String(args.VALUE ?? "");
		const broadcastMessage = shouldBroadcast ? normalizeName(args.MESSAGE) : null;
		if (!runtimeVariable) throw new Error("RUNTIME_VAR must be specified.");
		if (shouldBroadcast && !broadcastMessage) throw new Error("MESSAGE must be specified.");
		requireRuntimeVariables(this.runtime);
		this.touchBindings.set(target.id, {
			ownerTargetId: owner.id,
			broadcastMessage,
			...parseRuntimeBinding(runtimeVariable, value)
		});
		this.runtimeDependencyFailureReported = false;
		this.attachPointerListenerIfNeeded();
	}
	stopListeningForTouch(_args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		this.touchBindings.delete(owner.id);
		this.detachPointerListenerIfUnused();
	}
	listenForPose(args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		const poseName = normalizeName(args.POSE_NAME);
		const runtimeVariable = normalizeName(args.RUNTIME_VAR);
		const value = String(args.VALUE ?? "");
		if (!poseName) throw new Error("POSE_NAME must be specified.");
		if (!runtimeVariable) throw new Error("RUNTIME_VAR must be specified.");
		requireRuntimeVariables(this.runtime);
		this.requireAccumulatedPoseEvents();
		const binding = {
			ownerTargetId: owner.id,
			broadcastMessage: null,
			...parseRuntimeBinding(runtimeVariable, value)
		};
		const bindingsForPose = this.poseBindings.get(poseName) ?? /* @__PURE__ */ new Map();
		bindingsForPose.set(owner.id, binding);
		this.poseBindings.set(poseName, bindingsForPose);
		this.runtimeDependencyFailureReported = false;
		this.attachPoseListenerIfNeeded();
	}
	stopListeningForPose(args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		const poseName = normalizeName(args.POSE_NAME);
		if (!poseName) throw new Error("POSE_NAME must be specified.");
		this.removePoseBinding(owner.id, poseName);
	}
	stopAllPoseListeners(_args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		this.removeAllPoseBindingsForTarget(owner.id);
	}
	stopAllInputListeners(_args, util) {
		this.requireActiveRuntime();
		const owner = this.requireTarget(util);
		this.clearAssignments(owner);
		this.removeAllBindingsForTarget(owner.id);
	}
	requireActiveRuntime() {
		if (this.disposed) throw new Error("Async Input runtime has been disposed.");
	}
	requireTarget(util) {
		const target = util?.target;
		if (!target?.id) throw new Error("The current TurboWarp target is unavailable.");
		return target;
	}
	requireSpriteTarget(util) {
		const target = this.requireTarget(util);
		if (target.isStage) throw new Error("Touch input must be registered by a sprite or clone.");
		return target;
	}
	resolveActorTarget(value) {
		const actorName = normalizeName(value);
		if (!actorName) throw new Error("ACTOR must be specified.");
		const matches = this.runtime.targets.filter((target) => !target.isStage && String(target.lookupVariableByNameAndType?.("actorName", "")?.value ?? "") === actorName);
		if (matches.length === 0) throw new Error(`Actor not found: ${actorName}`);
		if (matches.length > 1) throw new Error(`Actor name is not unique: ${actorName}`);
		return matches[0];
	}
	requireAccumulatedPoseEvents() {
		const extension = this.runtime.ext_kubohiroyatm;
		if (!extension || typeof extension.supportsAccumulatedPoseEvents !== "function" || !extension.supportsAccumulatedPoseEvents()) throw new Error("TurboWarp TM accumulated pose events are unavailable. Load TurboWarp TM with temporalPoseScoring and accumulatedPoseEvents enabled.");
		return extension;
	}
	writeFromBackgroundEvent(binding) {
		let runtimeVariables;
		try {
			runtimeVariables = requireRuntimeVariables(this.runtime);
		} catch (error) {
			this.stopAllBindings();
			if (!this.runtimeDependencyFailureReported) {
				this.runtimeDependencyFailureReported = true;
				console.error("Async input bindings stopped.", error);
			}
			return false;
		}
		try {
			const value = binding.kind === "set" ? binding.value : this.evaluateArithmeticBinding(runtimeVariables, binding);
			writeRuntimeVariable(runtimeVariables, binding.runtimeVariable, value);
		} catch (error) {
			console.error("Async input binding update failed.", error);
			return true;
		}
		if (binding.broadcastMessage !== null) try {
			this.runtime.startHats("event_whenbroadcastreceived", { BROADCAST_OPTION: binding.broadcastMessage });
		} catch (error) {
			console.error("Async input binding broadcast failed.", error);
		}
		return true;
	}
	evaluateArithmeticBinding(runtimeVariables, binding) {
		const currentValue = readRuntimeVariable(runtimeVariables, binding.runtimeVariable);
		const currentNumber = Number(currentValue);
		if (!Number.isFinite(currentNumber)) throw new Error(`Runtime variable ${JSON.stringify(binding.runtimeVariable)} must contain a finite number.`);
		let result;
		switch (binding.operator) {
			case "+":
				result = currentNumber + binding.operand;
				break;
			case "-":
				result = currentNumber - binding.operand;
				break;
			case "*":
				result = currentNumber * binding.operand;
				break;
			case "/": result = currentNumber / binding.operand;
		}
		if (!Number.isFinite(result)) throw new Error(`Async input arithmetic result for ${JSON.stringify(binding.runtimeVariable)} must be finite.`);
		return result;
	}
	removeKeyBinding(ownerTargetId, keyId) {
		const bindingsForKey = this.keyBindings.get(keyId);
		bindingsForKey?.delete(ownerTargetId);
		if (bindingsForKey?.size === 0) this.keyBindings.delete(keyId);
		this.detachKeyListenerIfUnused();
	}
	removeAllKeyBindingsForTarget(ownerTargetId) {
		for (const [keyId, bindingsForKey] of this.keyBindings) {
			bindingsForKey.delete(ownerTargetId);
			if (bindingsForKey.size === 0) this.keyBindings.delete(keyId);
		}
		this.detachKeyListenerIfUnused();
	}
	removePoseBinding(ownerTargetId, poseName) {
		const bindingsForPose = this.poseBindings.get(poseName);
		bindingsForPose?.delete(ownerTargetId);
		if (bindingsForPose?.size === 0) this.poseBindings.delete(poseName);
		this.detachPoseListenerIfUnused();
	}
	removeAllPoseBindingsForTarget(ownerTargetId) {
		for (const [poseName, bindingsForPose] of this.poseBindings) {
			bindingsForPose.delete(ownerTargetId);
			if (bindingsForPose.size === 0) this.poseBindings.delete(poseName);
		}
		this.detachPoseListenerIfUnused();
	}
	removeAllTouchBindingsForTarget(ownerTargetId) {
		for (const [targetId, binding] of this.touchBindings) if (targetId === ownerTargetId || binding.ownerTargetId === ownerTargetId) this.touchBindings.delete(targetId);
		this.detachPointerListenerIfUnused();
	}
	removeAllBindingsForTarget(ownerTargetId) {
		this.removeAllKeyBindingsForTarget(ownerTargetId);
		this.removeAllTouchBindingsForTarget(ownerTargetId);
		this.removeAllPoseBindingsForTarget(ownerTargetId);
	}
	stopAllBindings() {
		this.keyBindings.clear();
		this.touchBindings.clear();
		this.poseBindings.clear();
		this.detachKeyListenerIfUnused();
		this.detachPointerListenerIfUnused();
		this.detachPoseListenerIfUnused();
	}
	attachKeyListenerIfNeeded() {
		if (this.keyListenerAttached || this.keyBindings.size === 0) return;
		window.addEventListener("keydown", this.handleKeyDown);
		this.keyListenerAttached = true;
	}
	detachKeyListenerIfUnused() {
		if (!this.keyListenerAttached || this.keyBindings.size > 0) return;
		window.removeEventListener("keydown", this.handleKeyDown);
		this.keyListenerAttached = false;
	}
	attachPointerListenerIfNeeded() {
		if (this.pointerListenerAttached || this.touchBindings.size === 0) return;
		this.runtime.renderer.canvas.addEventListener("pointerdown", this.handlePointerDown);
		this.pointerListenerAttached = true;
	}
	detachPointerListenerIfUnused() {
		if (!this.pointerListenerAttached || this.touchBindings.size > 0) return;
		this.runtime.renderer.canvas.removeEventListener("pointerdown", this.handlePointerDown);
		this.pointerListenerAttached = false;
	}
	attachPoseListenerIfNeeded() {
		if (this.poseListenerAttached || this.poseBindings.size === 0) return;
		this.runtime.on(ACCUMULATED_POSE_CHANGED_EVENT, this.handleAccumulatedPoseChanged);
		this.poseListenerAttached = true;
	}
	detachPoseListenerIfUnused() {
		if (!this.poseListenerAttached || this.poseBindings.size > 0) return;
		this.runtime.off(ACCUMULATED_POSE_CHANGED_EVENT, this.handleAccumulatedPoseChanged);
		this.poseListenerAttached = false;
	}
	registerRuntimeListeners() {
		if (this.runtimeListenersAttached) return;
		this.runtime.on("PROJECT_STOP_ALL", this.handleProjectBoundary);
		this.runtime.on("PROJECT_START", this.handleProjectBoundary);
		this.runtime.on("targetWasRemoved", this.handleTargetRemoved);
		this.runtime.on("RUNTIME_DISPOSED", this.handleRuntimeDisposed);
		this.runtimeListenersAttached = true;
	}
	unregisterRuntimeListeners() {
		if (!this.runtimeListenersAttached) return;
		this.runtime.off("PROJECT_STOP_ALL", this.handleProjectBoundary);
		this.runtime.off("PROJECT_START", this.handleProjectBoundary);
		this.runtime.off("targetWasRemoved", this.handleTargetRemoved);
		this.runtime.off("RUNTIME_DISPOSED", this.handleRuntimeDisposed);
		this.runtimeListenersAttached = false;
	}
};
//#endregion
//#region src/index.ts
if (extensionConfig.unsandboxed && !Scratch.extensions.unsandboxed) throw new Error(`${extensionConfig.name} must run unsandboxed.`);
Scratch.extensions.register(new AsyncInputExtension());
//#endregion

})(Scratch);
