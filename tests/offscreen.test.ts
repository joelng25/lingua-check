import { afterEach, expect, test } from 'bun:test';
let listener: (message: any, sender: any, respond: (value: any) => void) => boolean;
const previousChrome = globalThis.chrome;
const previousWorker = globalThis.Worker;
const previousWindow = globalThis.window;
let instance: FakeWorker;
let failCreation = false;
class FakeWorker {
  onmessage: ((event: any) => void) | null = null;
  onerror: (() => void) | null = null;
  messages: any[] = [];
  terminated = false;
  constructor() { if (failCreation) throw new Error('Worker blocked'); instance = this; }
  postMessage(message: any) { this.messages.push(message); }
  terminate() { this.terminated = true; }
}
const fakeChrome = { runtime: { id: 'test-extension', onMessage: { addListener(fn: typeof listener) { listener = fn; } } } };
Object.assign(globalThis, { chrome: fakeChrome, Worker: FakeWorker, window: { addEventListener() {} } });
await import('../src/offscreen/offscreen');
Object.assign(globalThis, { chrome: previousChrome, Worker: previousWorker, window: previousWindow });
afterEach(() => { failCreation = false; Object.assign(globalThis, { chrome: previousChrome, Worker: previousWorker, window: previousWindow }); });
const message = { target: 'local-engine', type: 'LOCAL_ENGINE_CHECK', text: 'hello', lang: 'en' };
function setup() { Object.assign(globalThis, { chrome: fakeChrome, Worker: FakeWorker }); }
test('offscreen transport rejects content scripts and other senders', () => {
  setup();
  expect(listener(message, { id: 'test-extension', tab: { id: 1 } }, () => {})).toBe(false);
  expect(listener(message, { id: 'other' }, () => {})).toBe(false);
});
test('offscreen resolves concurrent requests by id, reports errors, and recreates a failed worker', async () => {
  setup();
  const a = new Promise(resolve => listener(message, { id: 'test-extension' }, resolve));
  const b = new Promise(resolve => listener(message, { id: 'test-extension' }, resolve));
  const [first, second] = instance.messages;
  instance.onmessage!({ data: { id: second.id, ok: true, result: { matches: [] } } });
  expect(await b).toMatchObject({ ok: true });
  instance.onerror!();
  expect(await a).toMatchObject({ ok: false });
  expect(instance.terminated).toBe(true);
  const c = new Promise(resolve => listener(message, { id: 'test-extension' }, resolve));
  expect(instance.terminated).toBe(false);
  instance.onmessage!({ data: { id: first.id, ok: true } }); // obsolete message is ignored
  instance.onmessage!({ data: { id: instance.messages[0].id, ok: true, result: { matches: [] } } });
  expect(await c).toMatchObject({ ok: true });
  instance.onerror!();
});
test('offscreen handles worker creation failure and invalid payload without leaving pending work', async () => {
  setup();
  failCreation = true;
  const failed = await new Promise(resolve => listener(message, { id: 'test-extension' }, resolve));
  expect(failed).toMatchObject({ ok: false });
  const invalid = await new Promise(resolve => listener({ ...message, text: 'x'.repeat(2501) }, { id: 'test-extension' }, resolve));
  expect(invalid).toMatchObject({ ok: false });
});
