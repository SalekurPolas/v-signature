import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

function lastWidth(opts, config = {}) {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas, style: 'gel', lineWidth: 2, ...config });
    drawStroke(canvas, [[10, 10], [20, 20], [30, 25]], opts);
    const stroke = pad.strokes[0];
    return stroke[stroke.length - 1].width;
}

test('firm pen pressure widens the stroke', () => {
    assert.equal(lastWidth({ pointerType: 'pen', pressure: 1 }), 3);
});

test('light pen pressure narrows the stroke', () => {
    const width = lastWidth({ pointerType: 'pen', pressure: 0.1 });
    assert.ok(Math.abs(width - 1.2) < 1e-9, String(width));
});

test('pressure 0 is ignored', () => {
    assert.equal(lastWidth({ pointerType: 'pen', pressure: 0 }), 2);
});

test('mouse ignores pressure', () => {
    assert.equal(lastWidth({ pointerType: 'mouse', pressure: 1 }), 2);
});

test('pressure option can be turned off', () => {
    assert.equal(lastWidth({ pointerType: 'pen', pressure: 1 }, { pressure: false }), 2);
});
