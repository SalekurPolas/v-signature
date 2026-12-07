import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, drawStroke } from './helpers/fake-dom.js';
import vSignature from '../src/v-signature.js';

function setup(config = {}) {
    const env = setupDom();
    const pad = new vSignature(env.input, { canvas: env.canvas, ...config });
    const stroke = () => drawStroke(env.canvas, [[10, 10], [20, 20], [30, 25]]);
    return { ...env, pad, stroke };
}

function spy() {
    const fn = (...args) => { fn.calls.push(args); };
    fn.calls = [];
    return fn;
}

test('multiple change listeners all fire', () => {
    const { pad, stroke } = setup();
    const a = spy();
    const b = spy();
    pad.on('change', a);
    pad.on('change', b);
    stroke();
    assert.deepEqual(a.calls, [['data:image/png;base64,FAKE']]);
    assert.deepEqual(b.calls, [['data:image/png;base64,FAKE']]);
});

test('begin and end fire once per stroke', () => {
    const { pad, stroke } = setup();
    const begin = spy();
    const end = spy();
    pad.on('begin', begin);
    pad.on('end', end);
    stroke();
    assert.equal(begin.calls.length, 1);
    assert.equal(end.calls.length, 1);
});

test('off removes one listener', () => {
    const { pad, stroke } = setup();
    const a = spy();
    const b = spy();
    pad.on('change', a);
    pad.on('change', b);
    pad.off('change', a);
    stroke();
    assert.equal(a.calls.length, 0);
    assert.equal(b.calls.length, 1);
});

test('off without callback removes all', () => {
    const { pad, stroke } = setup();
    const a = spy();
    const b = spy();
    pad.on('change', a);
    pad.on('change', b);
    pad.off('change');
    stroke();
    assert.equal(a.calls.length, 0);
    assert.equal(b.calls.length, 0);
});

test('on returns the pad', () => {
    const { pad } = setup();
    assert.equal(pad.on('change', () => {}), pad);
});

test('listener removing itself does not skip others', () => {
    const { pad, stroke } = setup();
    const b = spy();
    const a = () => { pad.off('change', a); };
    pad.on('change', a);
    pad.on('change', b);
    stroke();
    assert.equal(b.calls.length, 1);
});

test('config onBegin/onEnd still called', () => {
    const onBegin = spy();
    const onEnd = spy();
    const { stroke } = setup({ onBegin, onEnd });
    stroke();
    assert.equal(onBegin.calls.length, 1);
    assert.equal(onEnd.calls.length, 1);
});
