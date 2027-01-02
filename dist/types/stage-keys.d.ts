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
    subscribeStageKeys(sample: (input: StageKeySample) => void, reset: (reason: StageKeyReset) => void): () => void;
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
export declare const supported: RegExp;
/** Opt in once per VM. The existing key-candidate API remains a keydown-only source. */
export declare function createStageKeys(source?: StageKeySource, clock?: () => number): StageKeys;
interface StagePort {
    keys?: StageKeys;
    resume?: () => void;
    listener?: (change: StageKeyChange) => void;
}
/** The standalone extension and the host composition bundle have separate module scopes. */
export declare function stagePort(runtime: object): StagePort;
/** Replace the display's input source without reviving held keys or leaking a previous subscription. */
export declare function provideStageKeys(runtime: object, source: StageKeySource, clock?: () => number): () => void;
export {};
