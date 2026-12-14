import { expect, it, vi } from 'vitest';
import { consumeStreamBody } from '../src/llm/resilience.js';

it('cancels an idle pending read on abort', async () => {
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({ cancel });
  const ac = new AbortController();
  const consuming = consumeStreamBody(body, ac.signal, () => {});
  ac.abort();
  expect(cancel).toHaveBeenCalledOnce();
  await consuming;
  expect(body.locked).toBe(false);
});

it('cancels upstream and preserves the consumer error', async () => {
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new Uint8Array([1])); },
    cancel
  });
  await expect(consumeStreamBody(body, undefined, () => { throw new Error('parse'); })).rejects.toThrow('parse');
  expect(cancel).toHaveBeenCalledOnce();
  expect(body.locked).toBe(false);
});
