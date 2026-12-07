import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

function setup() {
    const env = setupDom();
    const pad = new vSignature(env.input, { canvas: env.canvas });
    const stroke = (offset = 0) => drawStroke(env.canvas, [[10 + offset, 10], [20 + offset, 20], [30 + offset, 25]]);
    return { ...env, pad, stroke };
}

test('undo after clear restores the signature', () => {
    const { pad, stroke } = setup();
    stroke(0);
    stroke(5);
    pad.clear();
    pad.undo();
    assert.equal(pad.strokes.length, 2);
});

test('redo after undoing clear clears again', () => {
    const { pad, stroke } = setup();
    stroke(0);
    stroke(5);
    pad.clear();
    pad.undo();
    pad.redo();
    assert.equal(pad.isEmpty(), true);
});

test('history across clear', () => {
    const { pad, stroke } = setup();
    stroke(0);
    pad.clear();
    stroke(5);
    pad.undo();
    assert.equal(pad.isEmpty(), true);
    pad.undo();
    assert.equal(pad.strokes.length, 1);
    assert.equal(pad.strokes[0][0].x, 10);
});

test('stroke undo/redo still works', () => {
    const { pad, stroke } = setup();
    stroke(0);
    stroke(5);
    pad.undo();
    assert.equal(pad.strokes.length, 1);
    pad.redo();
    assert.equal(pad.strokes.length, 2);
});

test('clear on empty pad adds no history', () => {
    const { pad } = setup();
    pad.clear();
    assert.doesNotThrow(() => pad.undo());
    assert.equal(pad.isEmpty(), true);
});

test('undo after fromData removes loaded strokes one at a time (as before)', () => {
    const { pad, stroke } = setup();
    stroke(0);
    stroke(5);
    const data = pad.toData();
    const fresh = setup().pad;
    fresh.fromData(data);
    fresh.undo();
    assert.equal(fresh.strokes.length, 1);
    fresh.redo();
    assert.equal(fresh.strokes.length, 2);
});

test('fromData replaces earlier history', () => {
    const { pad, stroke } = setup();
    stroke(0);
    pad.clear();
    pad.fromData([[{ x: 1, y: 1 }]]);
    pad.undo();
    pad.undo();
    assert.equal(pad.isEmpty(), true);
});
