import {afterEach, expect, it, vi} from 'vitest';
import {EventEmitter} from 'node:events';
import {provideStageKeys, type StageKeySample, type StageKeyReset} from '../src/composition.js';
import {AsyncInputExtension} from '../src/extension.js';

afterEach(() => vi.unstubAllGlobals());

function fixture() {
  const target = {id: 'hero', isStage: false, drawableID: 5};
  const clone = {...target, id: 'clone', drawableID: 7};
  const threads: object[] = [];
  const startHats = vi.fn(() => {
    const thread = {};
    threads.push(thread);
    return [thread];
  });
  const runtime = Object.assign(new EventEmitter(), {startHats, targets: [target, clone]});
  vi.stubGlobal('Scratch', {
    vm: {runtime, editingTarget: target}, extensions: {},
    BlockType: {COMMAND:'command', EVENT:'event', BOOLEAN:'Boolean', REPORTER:'reporter'},
    ArgumentType: {STRING: 'string'}, translate: Object.assign((s: string) => s, {language: 'ja'})
  });
  const ext = new AsyncInputExtension();
  const util = {thread: {}, target}, other = {thread: {}, target: clone};
  let now = 0;
  function attach() {
    let emit!: (s: StageKeySample) => void, reset!: (reason: StageKeyReset) => void;
    const off = vi.fn();
    const detach = provideStageKeys(runtime, {
      acceptsInput: () => true,
      subscribeStageKeys(sample, clear) {emit = sample; reset = clear; return off;}
    }, () => now);
    return {emit, reset, off, detach};
  }
  return {runtime, startHats, ext, util, other, attach, threads, tick: () => {now += 250;}};
}

it('exposes translated menus, limits event selection to the editing target and reports missing sources', () => {
  const {runtime, ext, util, other, attach} = fixture();
  const menuItems = vi.fn(() => [{text: 'Jump', value: 'event#1'}]);
  Reflect.set(runtime, Symbol.for('@kubohiroya/turbowarp-named-values/symbols/v1'), {menuItems});
  expect(ext.eventMenu()).toEqual([{text: 'Jump', value: 'event#1'}]);
  expect(menuItems).toHaveBeenCalledWith('hero', 'event');
  const info = ext.getInfo();
  expect(info.blocks.find(b => b.opcode === 'whenKey')).toMatchObject({blockType: 'event', text: '物理キー [CODE] を [EDGE] とき'});
  expect(info.menus?.fixedKeys).toMatchObject({acceptReporters: false});
  expect(ext.keyDown({CODE: 'Space'}, util)).toBe(false);
  expect(ext.keyReason({}, util)).toBe('UNAVAILABLE');
  attach();
  expect(ext.keySeconds({CODE:'notAKnownCode'}, other)).toBe(0);
  expect(ext.keyReason({}, other)).toBe('UNKNOWN_CODE');
  expect(ext.keyReason({}, util)).toBe('UNAVAILABLE');
  expect(ext.keyAccepted({}, util)).toBe(true);
  expect(ext.keyReason({}, util)).toBe('');
});

it('snapshots each hat thread and keeps a forced reset silent across host replacements', () => {
  const {runtime, startHats, ext, util, attach, threads, tick} = fixture();
  const old = attach();
  const press = {type: 'down' as const, code: 'Space'};
  old.emit(press);
  old.emit({...press, repeat: true});
  old.emit(press);
  tick();
  expect(ext.keySeconds({CODE:'Space'}, util)).toBe(0.25);
  old.emit({type:'down', code:'ShiftLeft'});
  expect(ext.keyChord({CODE:'Space', SECOND:'ShiftLeft'}, util)).toBe(true);
  expect(ext.keyChord({CODE:'Space', SECOND:'Space'}, util)).toBe(false);
  old.emit({type:'up', code:'Space', shiftKey:true});
  old.emit({type:'up', code:'Space'});
  old.emit(press);
  expect(startHats).toHaveBeenCalledTimes(4);
  expect(startHats).toHaveBeenNthCalledWith(3, 'kubohiroyaasyncinput_whenKey', {CODE:'Space', EDGE:'up'});
  const release = {...util, thread:threads[2]!};
  expect(ext.inputCode({}, release)).toBe('Space');
  expect(ext.inputShift({}, release)).toBe(true);
  expect(ext.inputSeconds({}, release)).toBe(0.25);
  expect(ext.inputSeconds({}, {...util, thread: threads[0]!})).toBe(0);
  expect(ext.inputCode({}, util)).toBe('');
  old.reset('editing');
  old.emit({type:'up',code:'Space'});
  const current = attach();
  old.detach();
  old.emit(press);
  expect(old.off).toHaveBeenCalledOnce();
  expect(startHats).toHaveBeenCalledTimes(4);
  expect(ext.keyAvailable()).toBe(true);
  for (const boundary of ['PROJECT_STOP_ALL','PROJECT_START','PROJECT_LOADED','RUNTIME_DISPOSED']) {
    current.emit(press);
    expect(ext.keyDown({CODE:'Space'}, util)).toBe(true);
    runtime.emit(boundary);
    expect(ext.keyDown({CODE:'Space'}, util)).toBe(false);
  }
  expect(current.off).toHaveBeenCalledOnce();
  expect(ext.keyAvailable()).toBe(false);
  expect(startHats).toHaveBeenCalledTimes(8);
});

it('replaces only one target assignment, reports full delivery and never forwards text or retries', () => {
  const {runtime, ext, util, other, attach, tick} = fixture();
  const {emit} = attach();
  const bindings = new Map<object, string>();
  const bind = vi.fn((source:object, event:string) => {
    if (!event) return {ok:false, code:'NOT_FOUND'};
    bindings.set(source,event);
    return {ok:true, value: () => bindings.delete(source)};
  });
  const messages: unknown[] = [];
  const tryEmit = vi.fn((source: object, data: unknown) => {
    messages.push([bindings.get(source), data]);
    return {accepted:1, full:2, unavailable:3};
  });
  const args = {CODE:'KeyA', EDGE:'up', EVENT:'jump'};
  ext.assignKey(args, util);
  expect(ext.keyReason({},util)).toBe('UNAVAILABLE');
  Reflect.set(runtime, Symbol.for('@kubohiroya/turbowarp-events/events/v1'), {version:1,forTarget:()=>({bind, tryEmit})});
  ext.assignKey(args, util);
  ext.assignKey(args, other);
  ext.assignKey(args, util);
  ext.assignKey({...args, EVENT:'stop'}, other);
  ext.assignKey({...args, EVENT:''}, util);
  expect(ext.keyReason({},util)).toBe('NOT_FOUND');
  expect(bindings.size).toBe(2);
  const sample = {type:'down' as const, code:'KeyA', key:'private'};
  emit(sample); tick(); emit({...sample,type:'up'});
  const change = {code:'KeyA',type:'up',shift:false,heldMs:250};
  expect(messages).toEqual([['jump',change],['stop',change]]);
  expect(ext.keyDown(args,util)).toBe(false);
  expect(['accepted','full','unavailable'].map(RESULT=>ext.keyDelivery({RESULT}, util))).toEqual([1,2,3]);
  runtime.emit('targetWasRemoved',other.target);
  expect(bindings.size).toBe(1);
  ext.unassignKey(args,util);
  expect(bindings.size).toBe(0);
  ext.assignKey(args,util);
  runtime.emit('PROJECT_STOP_ALL');
  expect(bindings.size).toBe(0);
  emit(sample); emit({...sample,type:'up'});
  expect(tryEmit).toHaveBeenCalledTimes(2);
});

it('reconnects after the VM disposes the old project during SB3 reload', () => {
  const {runtime, ext, startHats} = fixture();
  const sources: Array<(e: StageKeySample) => void> = [];
  const off = vi.fn();
  const detach = provideStageKeys(runtime, {
    acceptsInput: () => true,
    subscribeStageKeys(emit) {sources.push(emit); return off;}
  });
  const down = {type: 'down' as const, code: 'Enter'};
  sources[0]!(down);
  runtime.emit('RUNTIME_DISPOSED');
  expect(ext.keyAvailable()).toBe(false);
  runtime.emit('PROJECT_LOADED');
  runtime.emit('PROJECT_LOADED');
  expect(sources).toHaveLength(2);
  sources[0]!(down);
  sources[1]!({type:'up',code:'Enter'});
  sources[1]!(down);
  expect(startHats).toHaveBeenCalledTimes(2);
  detach();
  runtime.emit('RUNTIME_DISPOSED');
  runtime.emit('PROJECT_LOADED');
  expect(sources).toHaveLength(2);
  expect(off).toHaveBeenCalledTimes(2);
});
