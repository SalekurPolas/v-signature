import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

function padWithStrokes(count = 1) {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    for (let i = 0; i < count; i++) {
        drawStroke(canvas, [[10 + i, 10], [20 + i, 20], [30 + i, 25]]);
    }
    return pad;
}

test('toData returns a copy', () => {
    const pad = padWithStrokes(1);
    const data = pad.toData();
    data[0][0].x = 999;
    data.push([]);
    assert.notEqual(pad.strokes[0][0].x, 999);
    assert.equal(pad.strokes.length, 1);
});

test('fromData round-trips', () => {
    const data = padWithStrokes(2).toData();
    const { input, canvas } = setupDom();
    const pad2 = new vSignature(input, { canvas });
    assert.equal(pad2.fromData(data), true);
    assert.deepEqual(pad2.toData(), data);
});

test('fromData rejects invalid data and keeps the pad', () => {
    const pad = padWithStrokes(1);
    const bad = [null, 'x', [1], [[{ x: 'a', y: 1 }]], [[{ x: NaN, y: 1 }]], [[{ y: 1 }]]];
    for (const value of bad) {
        assert.equal(pad.fromData(value), false, JSON.stringify(value));
        assert.equal(pad.strokes.length, 1);
    }
});

test('fromData([]) empties the pad', () => {
    const pad = padWithStrokes(1);
    assert.equal(pad.fromData([]), true);
    assert.equal(pad.isEmpty(), true);
});
