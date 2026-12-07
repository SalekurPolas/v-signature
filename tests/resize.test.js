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

test('fractional sizes do not make strokes drift on repeated resize', () => {
    const env = setupDom({ width: 345.5, height: 150.5, dpr: 1.25 });
    const pad = new vSignature(env.input, { canvas: env.canvas });
    drawStroke(env.canvas, [[100, 50], [199.7, 100], [300, 140]]);
    const before = pad.toData();
    for (let i = 0; i < 50; i++) pad.resize();
    assert.deepEqual(pad.toData(), before);
});

test('zooming (same pixels, new ratio) scales strokes to the new logical size', () => {
    const env = setupDom({ width: 400, height: 200, dpr: 1 });
    const pad = new vSignature(env.input, { canvas: env.canvas });
    drawStroke(env.canvas, [[100, 50], [200, 100], [300, 150]]);
    window.devicePixelRatio = 2;
    env.canvas.setRect(200, 100);
    pad.resize();
    assert.equal(pad.strokes[0][1].x, 100);
    assert.equal(pad.strokes[0][1].y, 50);
});

test('undo of clear then resize scales strokes once', () => {
    const { canvas, pad } = setup();
    pad.clear();
    pad.undo();
    canvas.setRect(200, 100);
    pad.resize();
    assert.equal(pad.strokes[0][1].x, 100);
    assert.equal(pad.strokes[0][1].y, 50);
});

test('changing only the width keeps the signature proportions', () => {
    const { canvas, pad } = setup();
    canvas.setRect(800, 200);
    pad.resize();
    // height did not change, so the signature keeps its size instead of stretching
    assert.equal(pad.strokes[0][1].x, 200);
    assert.equal(pad.strokes[0][1].y, 100);
});
