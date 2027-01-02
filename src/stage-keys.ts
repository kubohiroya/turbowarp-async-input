/** Host-provided physical input. Never forward a DOM event or any text to a project. */
export type StageKeyReset = 'blur' | 'hidden' | 'editing' | 'detached' | 'stop';
export type StageKeySample = Readonly<{
  type: 'down' | 'up';
  code: string;
  shiftKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}>;
export type StageKeyChange = Readonly<{
  type: 'down' | 'up';
  code: string;
  shift: boolean;
  heldMs: number;
}>;

export interface StageKeySource {
  /** False when another control owns input or composition is in progress. */
  acceptsInput(): boolean;
  /** Reset on lost focus, hidden documents, editing, detach, stop and project replacement. */
  subscribeStageKeys(
    sample: (input: StageKeySample) => void,
    reset: (reason: StageKeyReset) => void
  ): () => void;
}

export interface StageKeys {
  available(): boolean;
  acceptsInput(): boolean;
  isDown(code: string): boolean;
  allDown(codes: readonly string[]): boolean;
  heldMs(code: string): number;
  onKey(code: string, type: StageKeyChange['type'], fn: (event: StageKeyChange) => void): () => void;
  reset(reason: StageKeyReset): void;
  dispose(): void;
}

const supported = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Enter|NumpadEnter|Arrow(?:Left|Right|Up|Down)|Backspace|Escape|Shift(?:Left|Right))$/;

/** Opt in once per VM. The existing key-candidate API remains a keydown-only source. */
export function createStageKeys(source?: StageKeySource, clock: () => number = () => performance.now()): StageKeys {
  const pressed = new Map<string, number>();
  const listeners = new Set<(event: StageKeyChange) => void>();
  let disposed = false;
  const available = () => !disposed && !!source;
  const acceptsInput = () => !disposed && !!source?.acceptsInput();
  const reset = (_reason: StageKeyReset) => pressed.clear();
  const remove = source?.subscribeStageKeys(input => {
    if (disposed) return;
    if (!acceptsInput() || input.isComposing) return reset('editing');
    const {type, code} = input;
    if (!supported.test(code)) return;
    const start = pressed.get(code);
    let heldMs = 0;
    if (type === 'down') {
      if (start !== undefined || input.repeat || input.ctrlKey || input.metaKey || input.altKey) return;
      pressed.set(code, clock());
    } else {
      if (type !== 'up' || start === undefined) return;
      pressed.delete(code);
      heldMs = Math.max(0, clock() - start);
    }
    const change = Object.freeze({type, code, shift: !!input.shiftKey, heldMs});
    for (const listener of [...listeners]) {
      if (listeners.has(listener)) listener(change);
    }
  }, reset);

  return {
    available,
    acceptsInput,
    isDown: code => pressed.has(code),
    allDown: codes => codes.length > 0 && codes.every(code => pressed.has(code)),
    heldMs(code) {
      const start = pressed.get(code);
      return start === undefined ? 0 : Math.max(0, clock() - start);
    },
    onKey(code, type, fn) {
      if (disposed || !source || !supported.test(code)) return () => {};
      const listener = (event: StageKeyChange) => {
        if (event.type === type && event.code === code) fn(event);
      };
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reset,
    dispose() {
      if (disposed) return;
      disposed = true;
      reset('detached');
      listeners.clear();
      remove?.();
    }
  };
}
