import {describe, expect, it, vi} from 'vitest';
import {createStageKeys, type StageKeyChange, type StageKeySample, type StageKeyReset} from '../src/composition.js';

function fixture() {
  let now = 0;
  let accepts = true;
  const remove = vi.fn();
  let emit!: (sample: StageKeySample) => void;
  let reset!: (reason: StageKeyReset) => void;
  const keys = createStageKeys({
    acceptsInput: () => accepts,
    subscribeStageKeys(sample, clear) { emit = sample; reset = clear; return remove; }
  }, () => now);
  return {keys, emit, reset, remove, pause() { accepts = false; }, tick() { now += 250; }};
}

describe('physical stage keys', () => {
  it('is unavailable until the host opts in', () => {
    const keys = createStageKeys();
    expect([keys.available(), keys.acceptsInput(), keys.allDown([])]).toEqual([false, false, false]);
    keys.dispose();
  });

  it('matches physical code, reports transitions after state changes, and snapshots the hold duration', () => {
    const {keys, emit, tick} = fixture();
    const received: StageKeyChange[] = [];
    for (const type of ['down','up'] as const) keys.onKey('KeyA', type, event => {
      expect(keys.isDown(event.code)).toBe(type === 'down');
      received.push(event);
    });
    const ime = {code: 'KeyA', key: 'Process', keyCode: 229, type: 'down' as const};
    emit(ime);
    tick();
    const kana = {...ime, key: 'ち'};
    emit(kana);
    emit({...ime, repeat: true});
    expect(keys.heldMs('KeyA')).toBe(250);
    emit({type:'up', code:'KeyA', shiftKey:true, ctrlKey:true});
    emit({type:'up', code:'KeyA'});
    expect(keys.heldMs('KeyA')).toBe(0);
    expect(received).toEqual([
      {type:'down', code:'KeyA', shift:false, heldMs:0},
      {type:'up', code:'KeyA', shift:true, heldMs:250}
    ]);
    expect(Object.isFrozen(received[0])).toBe(true);
  });

  it('keeps chords, VMs and subscribers independent', () => {
    const {keys, emit} = fixture();
    const other = fixture();
    const fn = vi.fn();
    const off = keys.onKey('Digit1', 'down', fn);
    keys.onKey('Digit1', 'down', fn);
    off();
    for (const code of ['Digit1', 'ShiftRight', 'Enter']) emit({type:'down',code});
    expect(fn).toHaveBeenCalledTimes(1);
    expect(keys.allDown(['Digit1','ShiftRight','Enter'])).toBe(true);
    for (const code of ['Numpad1','ShiftLeft','NumpadEnter']) expect(keys.isDown(code)).toBe(false);
    expect(other.keys.isDown('Digit1')).toBe(false);
  });

  it('rejects shortcuts, composition, missing codes and input owned by UI', () => {
    const {keys, emit, pause} = fixture();
    for (const extra of [{code:''},{code:'Unidentified'},{altKey:true},{ctrlKey:true},{metaKey:true},{isComposing:true}]) {
      emit({type:'down',code:'Space',...extra});
      expect(keys.isDown('Space')).toBe(false);
    }
    pause();
    emit({type:'down',code:'Space'});
    expect(keys.acceptsInput()).toBe(false);
    expect(keys.isDown('Space')).toBe(false);
  });

  it('resets silently, ignores stray repeats and detaches once', () => {
    const {keys, emit, reset, remove} = fixture();
    const release = vi.fn();
    keys.onKey('Space','up',release);
    for (const reason of ['blur','hidden','editing','stop','detached'] as const) {
      emit({type:'down',code:'Space'});
      reset(reason);
      emit({type:'down',code:'Space',repeat:true});
      emit({type:'up',code:'Space'});
      expect(keys.isDown('Space')).toBe(false);
    }
    keys.dispose();
    keys.dispose();
    emit({type:'down',code:'Space'});
    expect(keys.isDown('Space')).toBe(false);
    expect(keys.available()).toBe(false);
    expect(release).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
