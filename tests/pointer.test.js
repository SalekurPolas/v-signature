import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

test('draws one stroke from pointer events', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    drawStroke(canvas, [[10, 10], [20, 20], [30, 25]]);
    assert.equal(pad.strokes.length, 1);
    assert.equal(pad.isEmpty(), false);
    assert.equal(input.value, 'data:image/png;base64,FAKE');
});
