import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

const POINTER_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'pointerenter'];

test('destroy removes canvas, button and window listeners', () => {
    const { input, canvas, makeButton } = setupDom();
    const buttons = { clear: makeButton(), undo: makeButton(), redo: makeButton(), save: makeButton() };
    const pad = new vSignature(input, { canvas, ...buttons });
    pad.destroy();
    for (const type of POINTER_EVENTS) {
        assert.equal(canvas.listenerCount(type), 0, type);
    }
    for (const [name, button] of Object.entries(buttons)) {
        assert.equal(button.listenerCount('click'), 0, name);
    }
    assert.equal((window.listeners.resize || []).length, 0);
});

test('destroyed pad ignores drawing', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    pad.destroy();
    drawStroke(canvas, [[10, 10], [20, 20]]);
    assert.equal(pad.isEmpty(), true);
});

test('destroy twice does not throw', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    pad.destroy();
    assert.doesNotThrow(() => pad.destroy());
});
