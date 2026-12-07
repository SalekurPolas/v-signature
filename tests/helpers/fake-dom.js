// Minimal fake DOM and canvas for testing vSignature in Node.

class FakeHTMLElement {}

function makeElement(tag) {
    const listeners = {};
    return Object.assign(new FakeHTMLElement(), {
        tagName: tag.toUpperCase(),
        style: {},
        value: '',
        parentNode: { insertBefore() {} },
        addEventListener(type, fn) {
            (listeners[type] ||= []).push(fn);
        },
        removeEventListener(type, fn) {
            if (!listeners[type]) return;
            listeners[type] = listeners[type].filter((f) => f !== fn);
        },
        listenerCount(type) {
            return (listeners[type] || []).length;
        },
        dispatch(type, props = {}) {
            const event = { preventDefault() {}, target: this, type, ...props };
            for (const fn of [...(listeners[type] || [])]) fn(event);
        },
    });
}

function makeContext() {
    const calls = [];
    const props = {};
    return new Proxy(props, {
        get(target, name) {
            if (name === 'calls') return calls;
            if (name === 'reset') return () => { calls.length = 0; };
            if (name in target) return target[name];
            return (...args) => { calls.push([name, ...args]); };
        },
        set(target, name, value) {
            target[name] = value;
            return true;
        },
    });
}

function makeCanvas(width, height) {
    const canvas = makeElement('canvas');
    const ctx = makeContext();
    let rect = { left: 0, top: 0, width, height };
    // a real canvas stores integer pixel sizes (fractions are truncated)
    let pixelWidth = 300;
    let pixelHeight = 150;
    Object.defineProperty(canvas, 'width', {
        get: () => pixelWidth,
        set: (v) => { pixelWidth = Math.trunc(v); },
    });
    Object.defineProperty(canvas, 'height', {
        get: () => pixelHeight,
        set: (v) => { pixelHeight = Math.trunc(v); },
    });
    canvas.setRect = (w, h) => { rect = { left: 0, top: 0, width: w, height: h }; };
    canvas.getBoundingClientRect = () => ({ ...rect });
    canvas.getContext = () => ctx;
    canvas.setPointerCapture = () => {};
    canvas.toDataURL = () => 'data:image/png;base64,FAKE';
    canvas.ctx = ctx;
    return canvas;
}

export function setupDom({ width = 300, height = 150, dpr = 1 } = {}) {
    const windowListeners = {};
    globalThis.window = {
        devicePixelRatio: dpr,
        listeners: windowListeners,
        addEventListener(type, fn) {
            (windowListeners[type] ||= []).push(fn);
        },
        removeEventListener(type, fn) {
            if (!windowListeners[type]) return;
            windowListeners[type] = windowListeners[type].filter((f) => f !== fn);
        },
    };
    globalThis.document = {
        querySelector: () => null,
        createElement: (tag) => (tag === 'canvas' ? makeCanvas(width, height) : makeElement(tag)),
    };
    globalThis.HTMLElement = FakeHTMLElement;
    delete globalThis.ResizeObserver;

    const input = makeElement('input');
    const canvas = makeCanvas(width, height);
    return { input, canvas, ctx: canvas.ctx, makeButton: () => makeElement('button') };
}

export function pointer(canvas, type, { x = 0, y = 0, id = 1, primary = true, button = 0, pointerType = 'mouse', pressure = 0.5 } = {}) {
    canvas.dispatch(type, {
        clientX: x,
        clientY: y,
        pointerId: id,
        isPrimary: primary,
        button,
        pointerType,
        pressure,
    });
}

export function drawStroke(canvas, points, opts = {}) {
    const [first, ...rest] = points;
    pointer(canvas, 'pointerdown', { ...opts, x: first[0], y: first[1] });
    for (const [x, y] of rest) {
        pointer(canvas, 'pointermove', { ...opts, x, y });
    }
    const last = points[points.length - 1];
    pointer(canvas, 'pointerup', { ...opts, x: last[0], y: last[1] });
}
