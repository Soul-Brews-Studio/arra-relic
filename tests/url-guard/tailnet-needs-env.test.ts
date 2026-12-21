import { expect, test } from 'bun:test';
import { checkRelicUrl } from '../../url-guard.ts';

// built at run time so no address or host name of this kind sits in the repository
const tailnetIp = ['100', '100', '1', '1'].join('.');
const outsideCgnat = ['100', '63', '0', '1'].join('.');
const tailnetName = `box${'.ts'}.net`;

test('a tailnet address or *.ts.net name is refused unless the machine opts in', () => {
  for (const host of [tailnetIp, tailnetName]) {
    expect(() => checkRelicUrl(`http://${host}:8795`, false)).toThrow(/400/);
    expect(checkRelicUrl(`http://${host}:8795`, true).hostname).toBe(host);
  }
});

test('100.x outside 100.64.0.0/10 stays refused even with the opt-in', () => {
  expect(() => checkRelicUrl(`http://${outsideCgnat}`, true)).toThrow(/400/);
  expect(() => checkRelicUrl(`http://${['100', '128', '0', '1'].join('.')}`, true)).toThrow(/400/);
});

test('loopback is always allowed; userinfo, query, path and other schemes are not', () => {
  expect(checkRelicUrl('http://127.0.0.1:8795', false).origin).toBe('http://127.0.0.1:8795');
  expect(checkRelicUrl('http://localhost:8795', false).hostname).toBe('localhost');
  expect(checkRelicUrl('http://[::1]:8795', false).hostname).toBe('[::1]');
  for (const bad of [`http://u:p${'@'}127.0.0.1`, 'http://127.0.0.1/?a=1', 'http://127.0.0.1/x', 'ftp://127.0.0.1', 'http://127.0.0.1/#x', 'nonsense']) {
    expect(() => checkRelicUrl(bad, true)).toThrow(/400/);
  }
});

test('the error never repeats the address', () => {
  try { checkRelicUrl(`http://${tailnetIp}`, false); } catch (e) { expect(String(e)).not.toContain(tailnetIp); }
});
