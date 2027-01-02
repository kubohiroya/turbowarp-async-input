import {eventMenu, eventMenus} from '@kubohiroya/turbowarp-runtime-adapter/ports';
import {projectOpcode} from '@kubohiroya/turbowarp-runtime-adapter/extension';
import {extensionConfig} from './config.js';
import {stagePort, supported, type StageKeyChange} from './stage-keys.js';

type Args = Record<string, unknown>;
type Util = ScratchBlockUtility;
type Receipt = {accepted: number; full: number; unavailable: number};
interface EventPort {
  bind(source: object, event: unknown): {ok: true; value: () => void} | {ok: false; code: string};
  tryEmit(source: object, data: StageKeyChange): Receipt;
}
interface Assignment {source: object; port: EventPort; release(): void}

const events = Symbol.for('@kubohiroya/turbowarp-events/events/v1');

export class PhysicalKeyBlocks {
  private readonly host = Scratch.vm.runtime;
  private readonly port = stagePort(this.host);
  private readonly opcode = projectOpcode(Scratch, extensionConfig.id, 'whenKey');
  protected readonly registerEventMenu = eventMenus([
    {opcode: projectOpcode(Scratch, extensionConfig.id, 'menu_events'), field: 'events'}
  ]);
  private inputs = new WeakMap<object, StageKeyChange>();
  private reasons = new WeakMap<object, string>();
  private receipts = new WeakMap<object, Receipt>();
  private readonly bindings = new Map<string, Map<TurboWarpTarget, Assignment>>();

  protected resumeKeys() { this.port.resume?.(); }

  constructor(enabled: boolean) {
    if (enabled) this.port.listener = this.dispatchKey;
  }

  private readonly dispatchKey = (change: StageKeyChange) => {
    const {type, code} = change;
    for (const thread of this.host.startHats(this.opcode, {CODE: code, EDGE: type}) ?? []) {
      if (thread && typeof thread === 'object') this.inputs.set(thread, change);
    }
    const owners = this.bindings.get(type + code);
    if (!owners) return;
    for (const [target, binding] of [...owners]) {
      if (owners.get(target) !== binding) continue;
      try {
        this.receipts.set(target, binding.port.tryEmit(binding.source, {...change}));
      } catch {
        this.receipts.set(target, {accepted: 0, full: 0, unavailable: 1});
      }
    }
  };

  protected clearAssignments(target?: TurboWarpTarget) {
    for (const [key, owners] of this.bindings) {
      for (const [owner, binding] of owners) {
        if (!target || target === owner) {
          owners.delete(owner);
          binding.release();
        }
      }
      if (!owners.size) this.bindings.delete(key);
    }
    if (target) this.receipts.delete(target);
  }

  protected resetKeys(dispose = false) {
    this.clearAssignments();
    this.inputs = new WeakMap();
    this.reasons = new WeakMap();
    this.receipts = new WeakMap();
    if (this.port.listener !== this.dispatchKey) return;
    this.port.keys?.reset('stop');
    if (dispose) {
      this.port.keys?.dispose();
      delete this.port.keys;
    }
  }

  private reason({thread}: Util, code = '') {
    if (thread) this.reasons.set(thread, code);
  }
  private keys(util: Util, ...codes: string[]) {
    const keys = this.port.keys;
    if (!keys?.available()) return this.reason(util, 'UNAVAILABLE');
    if (!codes.every(code => supported.test(code))) return this.reason(util, 'UNKNOWN_CODE');
    this.reason(util);
    return keys;
  }

  keyAvailable() {return this.port.keys?.available() ?? false;}
  keyAccepted(_: Args, util: Util) {return this.keys(util)?.acceptsInput() ?? false;}
  keyDown({CODE}: Args, util: Util) {return this.keys(util, String(CODE))?.isDown(String(CODE)) ?? false;}
  keyChord({CODE, SECOND}: Args, util: Util) {
    const pair = [String(CODE), String(SECOND)];
    return this.keys(util, ...pair)?.allDown(pair) ?? false;
  }
  keySeconds({CODE}: Args, util: Util) {return (this.keys(util, String(CODE))?.heldMs(String(CODE)) ?? 0) / 1000;}
  keyReason(_: Args, {thread}: Util) {return thread ? this.reasons.get(thread) ?? '' : '';}
  inputCode(_: Args, {thread}: Util) {return thread && this.inputs.get(thread)?.code || '';}
  inputSeconds(_: Args, {thread}: Util) {return thread ? (this.inputs.get(thread)?.heldMs ?? 0) / 1000 : 0;}
  inputShift(_: Args, {thread}: Util) {return thread && this.inputs.get(thread)?.shift || false;}
  keyDelivery({RESULT}: Args, {target}: Util) {
    if (RESULT !== 'accepted' && RESULT !== 'full' && RESULT !== 'unavailable') return 0;
    return this.receipts.get(target)?.[RESULT] ?? 0;
  }
  eventMenu() {
    this.registerEventMenu(this.host);
    return eventMenu(Scratch);
  }

  assignKey({CODE, EDGE, EVENT}: Args, util: Util) {
    if (!this.keys(util, String(CODE))) return;
    if (EDGE !== 'down' && EDGE !== 'up') return this.reason(util, 'UNKNOWN_EDGE');
    const {target} = util;
    const service = Reflect.get(this.host, events);
    const port: EventPort | undefined = service?.version === 1 && service.forTarget?.(target);
    if (!port?.bind || !port.tryEmit) return this.reason(util, 'UNAVAILABLE');
    const source = {};
    const result = port.bind(source, EVENT);
    if (!result.ok) return this.reason(util, result.code);
    const key = EDGE + String(CODE);
    const owners = this.bindings.get(key) ?? new Map();
    // Commit only after the new reference was checked in the caller's scope.
    owners.get(target)?.release();
    owners.set(target, {source, port, release: result.value});
    this.bindings.set(key, owners);
  }

  unassignKey({CODE, EDGE}: Args, util: Util) {
    if (!supported.test(String(CODE))) return this.reason(util, 'UNKNOWN_CODE');
    if (EDGE !== 'down' && EDGE !== 'up') return this.reason(util, 'UNKNOWN_EDGE');
    const key = EDGE + String(CODE);
    const owners = this.bindings.get(key);
    owners?.get(util.target)?.release();
    owners?.delete(util.target);
    if (!owners?.size) this.bindings.delete(key);
    this.reason(util);
  }
}
