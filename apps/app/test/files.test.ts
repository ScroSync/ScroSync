import { expect, it } from 'vitest';
import { saveFile } from '../storage/files.native';
import { device } from './device';

it('shares an export only after the whole file is written', async () => {
  await saveFile('backup.json', 'x'.repeat(1000), 'application/json');
  expect(device.shared).toEqual(['x'.repeat(1000)]);
});

it('shares an image as it is', async () => {
  device.shared.length = 0;
  await saveFile('recap.png', new Uint8Array([137, 80, 78, 71]), 'image/png');
  expect(device.shared).toEqual([new Uint8Array([137, 80, 78, 71])]);
});

it('reports a full disk instead of sharing an empty file', async () => {
  device.shared.length = 0;
  device.diskFull = true;
  await expect(saveFile('backup.json', 'x', 'application/json')).rejects.toThrow('No space left');
  expect(device.shared).toEqual([]);
});
