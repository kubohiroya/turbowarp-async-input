//#region src/stage-keys.ts
var supported = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Enter|NumpadEnter|Arrow(?:Left|Right|Up|Down)|Backspace|Escape|Shift(?:Left|Right))$/;
/** Opt in once per VM. The existing key-candidate API remains a keydown-only source. */
function createStageKeys(source, clock = () => performance.now()) {
	return trackStageKeys(source, clock);
}
function trackStageKeys(source, clock, changed) {
	const pressed = /* @__PURE__ */ new Map();
	const listeners = /* @__PURE__ */ new Set();
	let disposed = false;
	const available = () => !disposed && !!source;
	const acceptsInput = () => !disposed && !!source?.acceptsInput();
	const reset = (_reason) => pressed.clear();
	const remove = source?.subscribeStageKeys((input) => {
		if (disposed) return;
		if (!acceptsInput() || input.isComposing) return reset("editing");
		const { type, code } = input;
		if (typeof code !== "string" || !supported.test(code)) return;
		const start = pressed.get(code);
		let heldMs = 0;
		if (type === "down") {
			if (start !== void 0 || input.repeat || input.ctrlKey || input.metaKey || input.altKey) return;
			pressed.set(code, clock());
		} else {
			if (type !== "up" || start === void 0) return;
			pressed.delete(code);
			heldMs = Math.max(0, clock() - start);
		}
		const change = Object.freeze({
			type,
			code,
			shift: !!input.shiftKey,
			heldMs
		});
		changed?.(change);
		for (const listener of [...listeners]) if (listeners.has(listener)) listener(change);
	}, reset);
	return {
		available,
		acceptsInput,
		isDown: (code) => acceptsInput() && pressed.has(code),
		allDown: (codes) => acceptsInput() && codes.length > 0 && new Set(codes).size === codes.length && codes.every((code) => pressed.has(code)),
		heldMs(code) {
			if (!acceptsInput()) return 0;
			const start = pressed.get(code);
			return start === void 0 ? 0 : Math.max(0, clock() - start);
		},
		onKey(code, type, fn) {
			if (disposed || !source || !supported.test(code)) return () => {};
			const listener = (event) => {
				if (event.type === type && event.code === code) fn(event);
			};
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		reset,
		dispose() {
			if (disposed) return;
			disposed = true;
			reset("detached");
			listeners.clear();
			remove?.();
		}
	};
}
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
/** Replace the display's input source without reviving held keys or leaking a previous subscription. */
function provideStageKeys(runtime, source, clock = () => performance.now()) {
	const port = stagePort(runtime);
	port.keys?.dispose();
	delete port.keys;
	const resume = () => {
		port.keys ??= trackStageKeys(source, clock, (event) => port.listener?.(event));
	};
	port.resume = resume;
	resume();
	return () => {
		if (port.resume !== resume) return;
		delete port.resume;
		port.keys?.dispose();
		delete port.keys;
	};
}
//#endregion
//#region src/composition.ts
var POSE_CHANGE_REASONS = /* @__PURE__ */ new Set([
	"prediction",
	"reset",
	"stop"
]);
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function compositionError(code, message) {
	const error = new Error(message);
	Object.defineProperty(error, "code", { value: code });
	return error;
}
function abortError(code, message) {
	const error = compositionError(code, message);
	error.name = "AbortError";
	return error;
}
function validatePoseSource(value) {
	if (!isRecord(value) || typeof value.resetAccumulatedPose !== "function" || typeof value.subscribeAccumulatedPose !== "function") throw new TypeError("poseSource must provide resetAccumulatedPose() and subscribeAccumulatedPose(listener).");
	return value;
}
function validateKeySource(value) {
	if (!isRecord(value) || typeof value.subscribeKeyCandidate !== "function") throw new TypeError("keySource must provide subscribeKeyCandidate(listener).");
	return value;
}
function validateActorTouchSource(value) {
	if (!isRecord(value) || typeof value.subscribeActorTouchCandidate !== "function") throw new TypeError("actorTouchSource must provide subscribeActorTouchCandidate(listener).");
	return value;
}
function validateQrSource(value) {
	if (!isRecord(value) || typeof value.waitForQrText !== "function") throw new TypeError("qrSource must provide waitForQrText(options).");
	return value;
}
function validateNfcSource(value) {
	if (!isRecord(value) || typeof value.waitForNfcIdm !== "function") throw new TypeError("nfcSource must provide waitForNfcIdm(options).");
	return value;
}
function validateSignal(value) {
	if (value === void 0) return void 0;
	if (!isRecord(value) || typeof value.aborted !== "boolean" || typeof value.addEventListener !== "function" || typeof value.removeEventListener !== "function") throw compositionError("ASYNC-INPUT-COMPOSITION-002", "signal must be an AbortSignal.");
	return value;
}
function validateWaitOptions(value, methodName, candidateKind, extraKeys = /* @__PURE__ */ new Set()) {
	if (!isRecord(value) || !Object.hasOwn(value, "candidates") || Object.keys(value).some((key) => key !== "candidates" && key !== "signal" && !extraKeys.has(key)) || !Array.isArray(value.candidates) || value.candidates.length === 0) throw compositionError("ASYNC-INPUT-COMPOSITION-001", `${methodName} requires a non-empty candidates array.`);
	const candidates = /* @__PURE__ */ new Set();
	for (const candidate of value.candidates) {
		if (typeof candidate !== "string" || candidate.trim().length === 0) throw compositionError("ASYNC-INPUT-COMPOSITION-001", `Every ${candidateKind} candidate must be a non-empty string.`);
		const normalized = candidate.trim();
		if (candidates.has(normalized)) throw compositionError("ASYNC-INPUT-COMPOSITION-001", `${candidateKind} candidate is duplicated: ${normalized}`);
		candidates.add(normalized);
	}
	return {
		candidates,
		signal: validateSignal(value.signal)
	};
}
function validateOptionalName(value, fieldName) {
	if (value === void 0) return void 0;
	if (typeof value !== "string") throw compositionError("ASYNC-INPUT-COMPOSITION-001", `${fieldName} must be a string.`);
	return value.trim() || void 0;
}
function parsePoseEvent(value) {
	if (!isRecord(value)) return null;
	if (value.version !== 1 || typeof value.poseName !== "string" || typeof value.previousPoseName !== "string" || typeof value.score !== "number" || !Number.isFinite(value.score) || value.score < 0 || typeof value.reason !== "string" || !POSE_CHANGE_REASONS.has(value.reason) || typeof value.timestamp !== "number" || !Number.isFinite(value.timestamp)) return null;
	return value;
}
function parseKeyEvent(value) {
	if (!isRecord(value)) return null;
	if (value.version !== 1 || typeof value.code !== "string" || value.code.trim().length === 0 || value.code !== value.code.trim() || typeof value.repeat !== "boolean" || typeof value.isComposing !== "boolean" || typeof value.hasModifier !== "boolean" || typeof value.interactiveTarget !== "boolean" || typeof value.timestamp !== "number" || !Number.isFinite(value.timestamp)) return null;
	return value;
}
function parseActorTouchEvent(value) {
	if (!isRecord(value)) return null;
	if (value.version !== 1 || typeof value.actorId !== "string" || value.actorId.trim().length === 0 || value.actorId !== value.actorId.trim() || typeof value.primaryButton !== "boolean" || typeof value.topmost !== "boolean" || typeof value.actorNameUnique !== "boolean" || typeof value.timestamp !== "number" || !Number.isFinite(value.timestamp)) return null;
	return value;
}
function createAsyncInputComposition(options) {
	if (!isRecord(options)) throw new TypeError("Async Input composition options must be an object.");
	const poseSource = options.poseSource === void 0 ? null : validatePoseSource(options.poseSource);
	const keySource = options.keySource === void 0 ? null : validateKeySource(options.keySource);
	const actorTouchSource = options.actorTouchSource === void 0 ? null : validateActorTouchSource(options.actorTouchSource);
	const qrSource = options.qrSource === void 0 ? null : validateQrSource(options.qrSource);
	const nfcSource = options.nfcSource === void 0 ? null : validateNfcSource(options.nfcSource);
	let released = false;
	let generation = 0;
	let pending = null;
	let pendingPromise = null;
	function finish(wait, outcome) {
		if (wait.settled) return;
		wait.settled = true;
		let cleanupError = null;
		try {
			wait.unsubscribe?.();
		} catch {
			cleanupError = compositionError(wait.sourceFailureCode, `${wait.kind} candidate source cleanup failed.`);
		}
		wait.unsubscribe = null;
		if (wait.signal && wait.abortListener) try {
			wait.signal.removeEventListener("abort", wait.abortListener);
		} catch {
			cleanupError ??= compositionError("ASYNC-INPUT-COMPOSITION-002", "AbortSignal cleanup failed.");
		}
		wait.abortListener = null;
		if (pending === wait) pending = null;
		if ("error" in outcome) wait.reject(outcome.error);
		else if (cleanupError) wait.reject(cleanupError);
		else wait.resolve(outcome.candidate);
	}
	function cancelPending(code, message) {
		if (pending) finish(pending, { error: abortError(code, message) });
		if (pendingPromise && !pendingPromise.settled) {
			pendingPromise.controller.abort();
			pendingPromise = null;
		}
	}
	function unavailableSource(kind) {
		return Promise.reject(compositionError("ASYNC-INPUT-COMPOSITION-007", `No ${kind} candidate source was provided.`));
	}
	function startWait(startOptions) {
		cancelPending("ASYNC-INPUT-COMPOSITION-004", `${startOptions.kind} candidate wait was superseded by a newer wait.`);
		const activeGeneration = ++generation;
		return new Promise((resolve, reject) => {
			const wait = {
				generation: activeGeneration,
				kind: startOptions.kind,
				sourceFailureCode: startOptions.sourceFailureCode,
				candidates: startOptions.candidates,
				signal: startOptions.signal,
				resolve,
				reject,
				unsubscribe: null,
				abortListener: null,
				lastPoseName: null,
				settled: false
			};
			pending = wait;
			if (wait.signal) {
				wait.abortListener = () => {
					finish(wait, { error: abortError("ASYNC-INPUT-COMPOSITION-004", `${wait.kind} candidate wait was aborted.`) });
				};
				wait.signal.addEventListener("abort", wait.abortListener, { once: true });
			}
			try {
				const unsubscribe = startOptions.subscribe((value) => {
					if (wait.settled || pending !== wait || wait.generation !== generation) return;
					let candidate;
					try {
						candidate = startOptions.selectCandidate(value, wait);
					} catch {
						finish(wait, { error: compositionError(startOptions.invalidEventCode, startOptions.invalidEventMessage) });
						return;
					}
					if (candidate === null || !wait.candidates.has(candidate)) return;
					finish(wait, { candidate });
				});
				if (typeof unsubscribe !== "function") throw compositionError(startOptions.sourceFailureCode, `${startOptions.kind} candidate source subscription must return an unsubscribe function.`);
				wait.unsubscribe = unsubscribe;
				if (wait.settled) {
					wait.unsubscribe();
					wait.unsubscribe = null;
				}
			} catch (error) {
				finish(wait, { error: error instanceof Error ? error : compositionError(startOptions.sourceFailureCode, `${startOptions.kind} candidate source subscription failed.`) });
			}
		});
	}
	function requireActive() {
		return released ? compositionError("ASYNC-INPUT-COMPOSITION-003", "Async Input composition has been released.") : null;
	}
	function rejectPreAborted(kind, validated) {
		return validated.signal?.aborted ? Promise.reject(abortError("ASYNC-INPUT-COMPOSITION-004", `${kind} candidate wait was aborted.`)) : null;
	}
	async function waitForPromiseCandidate(kind, validated, source) {
		cancelPending("ASYNC-INPUT-COMPOSITION-004", `${kind} candidate wait was superseded by a newer wait.`);
		const activeGeneration = ++generation;
		const controller = new AbortController();
		const promiseWait = {
			kind,
			controller,
			settled: false
		};
		pendingPromise = promiseWait;
		const abort = () => controller.abort();
		validated.signal?.addEventListener("abort", abort, { once: true });
		try {
			while (!controller.signal.aborted) {
				const candidate = String(await source({ signal: controller.signal })).trim();
				if (pendingPromise !== promiseWait || promiseWait.settled || activeGeneration !== generation) throw abortError("ASYNC-INPUT-COMPOSITION-004", `${kind} candidate wait was superseded by a newer wait.`);
				if (validated.candidates.has(candidate)) return candidate;
			}
			throw abortError("ASYNC-INPUT-COMPOSITION-004", `${kind} candidate wait was aborted.`);
		} finally {
			promiseWait.settled = true;
			validated.signal?.removeEventListener("abort", abort);
			if (pendingPromise === promiseWait) pendingPromise = null;
		}
	}
	return Object.freeze({
		waitForPoseCandidate(waitOptions) {
			const inactive = requireActive();
			if (inactive) return Promise.reject(inactive);
			const validated = validateWaitOptions(waitOptions, "waitForPoseCandidate", "Pose");
			const preAborted = rejectPreAborted("pose", validated);
			if (preAborted) return preAborted;
			if (!poseSource) return unavailableSource("pose");
			cancelPending("ASYNC-INPUT-COMPOSITION-004", "Pose candidate wait was superseded by a newer wait.");
			try {
				poseSource.resetAccumulatedPose();
			} catch {
				return Promise.reject(compositionError("ASYNC-INPUT-COMPOSITION-006", "poseSource.resetAccumulatedPose failed."));
			}
			return startWait({
				...validated,
				kind: "pose",
				invalidEventCode: "ASYNC-INPUT-COMPOSITION-005",
				invalidEventMessage: "Pose source published an invalid accumulated pose event.",
				sourceFailureCode: "ASYNC-INPUT-COMPOSITION-006",
				subscribe: (listener) => poseSource.subscribeAccumulatedPose(listener),
				selectCandidate(value, wait) {
					const event = parsePoseEvent(value);
					if (!event) throw new Error("invalid pose event");
					if (event.poseName === event.previousPoseName || event.poseName === wait.lastPoseName) return null;
					wait.lastPoseName = event.poseName;
					return event.poseName || null;
				}
			});
		},
		waitForKeyCandidate(waitOptions) {
			const inactive = requireActive();
			if (inactive) return Promise.reject(inactive);
			const validated = validateWaitOptions(waitOptions, "waitForKeyCandidate", "Key");
			const preAborted = rejectPreAborted("key", validated);
			if (preAborted) return preAborted;
			if (!keySource) return unavailableSource("key");
			return startWait({
				...validated,
				kind: "key",
				invalidEventCode: "ASYNC-INPUT-COMPOSITION-008",
				invalidEventMessage: "Key source published an invalid key candidate event.",
				sourceFailureCode: "ASYNC-INPUT-COMPOSITION-009",
				subscribe: (listener) => keySource.subscribeKeyCandidate(listener),
				selectCandidate(value) {
					const event = parseKeyEvent(value);
					if (!event) throw new Error("invalid key event");
					if (event.repeat || event.isComposing || event.hasModifier || event.interactiveTarget) return null;
					return event.code;
				}
			});
		},
		waitForActorTouchCandidate(waitOptions) {
			const inactive = requireActive();
			if (inactive) return Promise.reject(inactive);
			const validated = validateWaitOptions(waitOptions, "waitForActorTouchCandidate", "Actor touch");
			const preAborted = rejectPreAborted("actor touch", validated);
			if (preAborted) return preAborted;
			if (!actorTouchSource) return unavailableSource("actor touch");
			return startWait({
				...validated,
				kind: "actor touch",
				invalidEventCode: "ASYNC-INPUT-COMPOSITION-010",
				invalidEventMessage: "Actor touch source published an invalid candidate event.",
				sourceFailureCode: "ASYNC-INPUT-COMPOSITION-011",
				subscribe: (listener) => actorTouchSource.subscribeActorTouchCandidate(listener),
				selectCandidate(value) {
					const event = parseActorTouchEvent(value);
					if (!event) throw new Error("invalid actor touch event");
					if (!event.primaryButton || !event.topmost || !event.actorNameUnique) return null;
					return event.actorId;
				}
			});
		},
		waitForQrCandidate(waitOptions) {
			const inactive = requireActive();
			if (inactive) return Promise.reject(inactive);
			const validated = validateWaitOptions(waitOptions, "waitForQrCandidate", "QR", /* @__PURE__ */ new Set(["cameraId"]));
			const preAborted = rejectPreAborted("QR", validated);
			if (preAborted) return preAborted;
			if (!qrSource) return unavailableSource("QR");
			const cameraId = validateOptionalName(waitOptions.cameraId, "cameraId");
			return waitForPromiseCandidate("QR", validated, (sourceOptions) => qrSource.waitForQrText(cameraId === void 0 ? sourceOptions : {
				...sourceOptions,
				cameraId
			}));
		},
		waitForNfcCandidate(waitOptions) {
			const inactive = requireActive();
			if (inactive) return Promise.reject(inactive);
			const validated = validateWaitOptions(waitOptions, "waitForNfcCandidate", "NFC", /* @__PURE__ */ new Set(["readerId"]));
			const preAborted = rejectPreAborted("NFC", validated);
			if (preAborted) return preAborted;
			if (!nfcSource) return unavailableSource("NFC");
			const readerId = validateOptionalName(waitOptions.readerId, "readerId");
			return waitForPromiseCandidate("NFC", validated, (sourceOptions) => nfcSource.waitForNfcIdm(readerId === void 0 ? sourceOptions : {
				...sourceOptions,
				readerId
			}));
		},
		releaseAll() {
			if (released) return;
			released = true;
			generation += 1;
			cancelPending("ASYNC-INPUT-COMPOSITION-004", "Candidate wait was cancelled because the composition was released.");
		}
	});
}
//#endregion
export { createAsyncInputComposition, createStageKeys, provideStageKeys };
