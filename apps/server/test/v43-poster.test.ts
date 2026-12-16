import { expect, it } from 'vitest';
import { validatePng } from '../../web/src/components/flagships/poster';

it('accepts only PNG signatures above 1000 bytes', async () => {
  const signature = Uint8Array.of(137,80,78,71,13,10,26,10);
  await expect(validatePng(new Blob([signature,new Uint8Array(992)]))).rejects.toThrow();
  await expect(validatePng(new Blob([new Uint8Array(1024)]))).rejects.toThrow();
  const png = new Blob([signature,new Uint8Array(993)]);
  expect(await validatePng(png)).toBe(png);
});
