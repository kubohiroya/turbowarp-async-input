const codes = [
  ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', letter => 'Key' + letter),
  ...Array.from('0123456789', n => 'Digit' + n),
  ...Array.from('0123456789', n => 'Numpad' + n)
];
const special = ['Space','Enter','NumpadEnter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Backspace','Escape','ShiftLeft','ShiftRight'];
const japanese = ['スペース','エンター','テンキーのエンター','左矢印','右矢印','上矢印','下矢印','後退','エスケープ','左シフト','右シフト'];
const english = ['Space','Enter','Numpad Enter','Left arrow','Right arrow','Up arrow','Down arrow','Backspace','Escape','Left Shift','Right Shift'];

export function keyMenus(ja: boolean) {
  const names = codes.map(code => code.startsWith('Key') ? code.slice(3) :
    (code.startsWith('Digit') ? (ja ? '数字 ' : 'Digit ') : (ja ? 'テンキー ' : 'Numpad ')) + code.slice(-1));
  const labels = [...names, ...(ja ? japanese : english)];
  const items = [...codes, ...special].map((value, i) => ({text: labels[i] + ' (' + value + ')', value}));
  return {
    keys: {acceptReporters: true, items}, fixedKeys: {acceptReporters: false, items},
    edges: {acceptReporters: false, items: [{text: ja ? '押した' : 'pressed', value: 'down'},
      {text: ja ? '離した' : 'released', value: 'up'}]},
    events: {acceptReporters: true, items: 'eventMenu'},
    results: {acceptReporters: false, items: ['accepted','full','unavailable'].map((value, i) =>
      ({value, text: ja ? ['受理','満杯','利用不可'][i] : value}))}
  };
}
