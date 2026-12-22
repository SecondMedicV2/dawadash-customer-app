import assert from 'node:assert/strict';
import test from 'node:test';
import { visibleCrop } from './cameraCrop.mjs';

test('the photo is exactly what the frame shows', () => {
  assert.deepEqual(visibleCrop(1440, 1920, 300, 400), { x: 0, y: 0, width: 1440, height: 1920 });
  assert.deepEqual(visibleCrop(1920, 1080, 300, 300), { x: 420, y: 0, width: 1080, height: 1080 });
  assert.deepEqual(visibleCrop(1080, 1920, 300, 300), { x: 0, y: 420, width: 1080, height: 1080 });
});
