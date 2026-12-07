import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke, pointer } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

test('draws one stroke from pointer events', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    drawStroke(canvas, [[10, 10], [20, 20], [30, 25]]);
    assert.equal(pad.strokes.length, 1);
    assert.equal(pad.isEmpty(), false);
    assert.equal(input.value, 'data:image/png;base64,FAKE');
});

test('second finger does not discard the current stroke', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    pointer(canvas, 'pointerdown', { id: 1, x: 10, y: 10 });
    pointer(canvas, 'pointermove', { id: 1, x: 20, y: 20 });
    pointer(canvas, 'pointerdown', { id: 2, primary: false, x: 50, y: 50 });
    pointer(canvas, 'pointermove', { id: 1, x: 30, y: 30 });
    pointer(canvas, 'pointerup', { id: 1, x: 30, y: 30 });
    assert.equal(pad.strokes.length, 1);
    assert.equal(pad.strokes[0].length, 3);
});

test('pointerup from another pointer does not end the stroke', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    pointer(canvas, 'pointerdown', { id: 1, x: 10, y: 10 });
    pointer(canvas, 'pointerup', { id: 2, primary: false, x: 50, y: 50 });
    pointer(canvas, 'pointermove', { id: 1, x: 20, y: 20 });
    pointer(canvas, 'pointerup', { id: 1, x: 20, y: 20 });
    assert.equal(pad.strokes.length, 1);
    assert.equal(pad.strokes[0].length, 2);
});

test('right click does not draw', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    drawStroke(canvas, [[1, 1], [5, 5]], { button: 2 });
    assert.equal(pad.isEmpty(), true);
});

test('stopDrawing() with no event still finishes the stroke', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    pointer(canvas, 'pointerdown', { x: 10, y: 10 });
    pointer(canvas, 'pointermove', { x: 20, y: 20 });
    pad.stopDrawing();
    assert.equal(pad.strokes.length, 1);
});
