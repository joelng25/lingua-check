import { expect, test } from 'bun:test';
import { WorkerEngine } from '../src/engines/worker-client';

test('simultaneous checks create only one offscreen document; creation failures retry without network', async () => {
  const original = globalThis.chrome;
  let creates = 0;
  let fail = true;
  let exists = false;
  const chromeMock = {
    runtime: {
      ContextType: { OFFSCREEN_DOCUMENT: 'OFFSCREEN_DOCUMENT' },
      getContexts: async () => exists ? [{}] : [],
      sendMessage: async () => ({ ok: true, result: { matches: [] } }),
    },
    offscreen: { Reason: { WORKERS: 'WORKERS' }, createDocument: async () => { creates++; if (fail) throw new Error('not available'); exists = true; } },
  };
  Object.assign(globalThis, { chrome: chromeMock });
  try {
    const engine = new WorkerEngine();
    const failed = await Promise.allSettled([engine.check('hello', 'en'), engine.check('hello', 'en')]);
    expect(failed.every(r => r.status === 'rejected')).toBe(true);
    expect(creates).toBe(1);
    fail = false;
    await Promise.all([engine.check('hello', 'en'), engine.check('hello', 'en')]);
    expect(creates).toBe(2);
    await engine.check('hello', 'en');
    expect(creates).toBe(2);
  } finally { Object.assign(globalThis, { chrome: original }); }
});
