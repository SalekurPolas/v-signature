import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

function setup() {
    const env = setupDom({ width: 400, height: 200 });
    const pad = new vSignature(env.input, { canvas: env.canvas });
    drawStroke(env.canvas, [[100, 50], [200, 100], [300, 150]]);
    return { ...env, pad };
}

test('shrinking the pad scales strokes', () => {
    const { canvas, pad } = setup();
    canvas.setRect(200, 100);
    pad.resize();
    const point = pad.strokes[0][1];
    assert.equal(point.x, 100);
    assert.equal(point.y, 50);
});

test('hidden pad does not scale strokes', () => {
    const { canvas, pad } = setup();
    const before = pad.toData();
    canvas.setRect(0, 0);
    pad.resize();
    assert.deepEqual(pad.toData(), before);
});

test('same size does not change strokes', () => {
    const { pad } = setup();
    const before = pad.toData();
    pad.resize();
    pad.resize();
    assert.deepEqual(pad.toData(), before);
});

test('an undone clear comes back at the new size', () => {
    const { canvas, pad } = setup();
    pad.clear();
    canvas.setRect(200, 100);
    pad.resize();
    pad.undo();
    const point = pad.strokes[0][1];
    assert.equal(point.x, 100);
    assert.equal(point.y, 50);
});
