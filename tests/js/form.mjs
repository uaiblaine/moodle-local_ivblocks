// Headless checks of the edit form's module (amd/src/fbmain.js): the submit held while a file uploads, what it does when
// the modal closes meanwhile, and what the author is told. Core's modules are stubs, the modal a copy of what core's
// modalform.js and modal.js do with its root: hiding destroys the modal, which leaves the page while the object keeps it.
// It loads amd/build under jsdom, so run `mdl grunt` after an amd/src edit. Run: tests/js/run.sh form.
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const root = new URL('../../', import.meta.url).pathname;
const dom = new JSDOM('<!doctype html><html><body></body></html>', {pretendToBeVisual: true, url: 'http://x/'});
for (const key of Object.getOwnPropertyNames(dom.window)) {
    if (!(key in globalThis)) {
        try {
            globalThis[key] = dom.window[key];
        } catch (e) {
            // Read-only.
        }
    }
}
globalThis.window = dom.window;
globalThis.document = dom.window.document;
document.elementFromPoint = () => null;
dom.window.HTMLElement.prototype.getClientRects = () => [];
dom.window.Range.prototype.getClientRects = () => [];
dom.window.Range.prototype.getBoundingClientRect = () => ({left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0});
class Observer {
    observe() {
        return null;
    }
    unobserve() {
        return null;
    }
    disconnect() {
        return null;
    }
}
globalThis.ResizeObserver = dom.window.ResizeObserver = Observer;
globalThis.IntersectionObserver = dom.window.IntersectionObserver = Observer;
// Node has a FormData of its own, which does not take jsdom's File.
globalThis.FormData = dom.window.FormData;
globalThis.M = dom.window.M = {cfg: {wwwroot: 'http://x', sesskey: 'k'}};

let toasts = [];
const exceptions = [];
const strings = {savewaiting: 'Waiting for a file', filesnotkept: 'Not kept: '};
const stubs = {
    'mod_flexbook/type/base': class {
        onEditFormLoaded(form) {
            return [form.modal.getRoot()[0].querySelector('.modal-body')];
        }
    },
    'core_filters/events': {notifyFilterContentUpdated: () => null},
    'core/str': {getString: async(id, component, a) => (strings[id] || id) + (a === undefined ? '' : a),
        getStrings: async(list) => list.map((item) => item.key)},
    'core/ajax': {call: () => [Promise.resolve({})]},
    'core/notification': {exception: (e) => exceptions.push(e)},
    'core/toast': {add: async(message, options) => toasts.push([await message, options])},
};
const modules = {};
const load = (name) => {
    if (name in stubs) {
        return stubs[name];
    }
    if (name in modules) {
        return modules[name];
    }
    const file = `${root}amd/build/${name.slice('local_ivblocks/'.length)}.min.js`;
    let value;
    const define = (...args) => {
        const factory = args.pop();
        const deps = Array.isArray(args[args.length - 1]) ? args.pop() : [];
        const exported = {};
        const result = factory(...deps.map((dep) => (dep === 'exports' ? exported : load(dep))));
        value = result === undefined ? exported : result;
    };
    define.amd = {};
    new Function('define', readFileSync(file, 'utf8'))(define);
    modules[name] = value;
    return value;
};
dom.window.define = Object.assign(() => null, {amd: {}});
dom.window.require = (deps, resolve, reject) => {
    try {
        resolve(...deps.map((dep) => load(dep)));
    } catch (e) {
        reject(e);
    }
};

let failures = 0;
let passes = 0;
const check = (label, condition, detail) => {
    if (condition) {
        passes++;
        console.log(`ok   ${label}`);
    } else {
        failures++;
        console.log(`FAIL ${label}${detail === undefined ? '' : ': ' + JSON.stringify(detail)}`);
    }
};
const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));

// The pending upload: the draft upload endpoint answers when the check lets it.
let release = null;
globalThis.fetch = dom.window.fetch = () => new Promise((resolve) => {
    release = () => resolve({ok: true, json: async() => ({url: 'http://x/draftfile.php/5/user/draft/7/a.png'})});
});

const events = {FORM_SUBMITTED: 'submitted', SUBMIT_BUTTON_PRESSED: 'pressed', SERVER_VALIDATION_ERROR: 'servererror'};
const modalForm = () => {
    const element = document.createElement('div');
    element.innerHTML = '<div class="modal-dialog"><div class="modal-body"><form>'
        + '<input type="hidden" name="content"><input type="hidden" name="blocksdraftitemid" value="7">'
        + '<input type="hidden" name="contextid" value="9"><input type="hidden" name="cmid" value="3">'
        + '<div data-region="local_ivblocks-holder"></div></form></div>'
        + '<div class="modal-footer"><button type="button" data-action="cancel">Cancel</button>'
        + '<button type="button" data-action="save">Save</button></div></div>';
    const holder = element.querySelector('[data-region]');
    holder.dataset.imagetypes = '["image/png"]';
    holder.dataset.toolconfig = '{"paste":{"imagesForeign":"Without their file: {count}"}}';
    document.body.append(element);
    return {
        events,
        submitted: [],
        modal: {getRoot: () => [element]},
        addEventListener: (...args) => element.addEventListener(...args),
        trigger: (name, detail = null) => {
            const event = new window.CustomEvent(name, {detail, cancelable: true});
            element.dispatchEvent(event);
            return event;
        },
        async submitFormAjax() {
            this.submitted.push(element.querySelector('input[name="content"]').value);
        },
        close: () => element.remove(),
        element,
        save: element.querySelector('[data-action="save"]'),
        cancel: element.querySelector('[data-action="cancel"]'),
        status: () => element.querySelector('.modal-footer [role="status"]'),
    };
};
const loaded = load('local_ivblocks/fbmain');
const Blocks = loaded.default || loaded;
const open = async() => {
    toasts = [];
    release = null;
    const form = modalForm();
    new Blocks().onEditFormLoaded(form, null);
    await tick(60);
    form.text = form.element.querySelector('.ProseMirror');
    return form;
};
const clipboard = (types, files) => ({getData: (type) => types[type] || '', files, types: Object.keys(types)});
const paste = (form, types, files = []) => {
    const event = new window.Event('paste', {bubbles: true, cancelable: true});
    Object.defineProperty(event, 'clipboardData', {value: clipboard(types, files)});
    form.text.dispatchEvent(event);
};
const startUpload = async(form) => {
    paste(form, {}, [new window.File(['x'], 'a.png', {type: 'image/png'})]);
    await tick();
};

// 1. Nothing uploading: Save submits at once and says nothing.
let form = await open();
check('the editor mounts in the form', form.text !== null, exceptions.map(String));
form.trigger(events.SUBMIT_BUTTON_PRESSED);
check('with nothing uploading no wait is announced', form.status() === null);
await tick();
check('and the form is submitted', form.submitted.length === 1);
form.close();

// 2. Uploading: the submit waits, says so, and goes on when the upload ends.
form = await open();
await startUpload(form);
check('the upload is running', release !== null);
form.trigger(events.SUBMIT_BUTTON_PRESSED);
await tick();
check('Save waits for it', form.submitted.length === 0);
check('and says so beside the button, in a live region', form.status() !== null
    && form.status().textContent === 'Waiting for a file', form.element.querySelector('.modal-footer').innerHTML);
check('Save reads as unavailable; Cancel does not', form.save.getAttribute('aria-disabled') === 'true'
    && form.cancel.getAttribute('aria-disabled') !== 'true' && !form.cancel.hasAttribute('disabled'));
form.trigger(events.SUBMIT_BUTTON_PRESSED);
release();
await tick(30);
check('when the upload ends the form is submitted once, with the image', form.submitted.length === 1
    && form.submitted[0].includes('draft/7/a.png'), form.submitted);
check('and the wait is over', form.status() === null && form.save.getAttribute('aria-disabled') === 'false');
form.close();

// 3. The modal closed while the submit waited: nothing is saved.
form = await open();
await startUpload(form);
form.trigger(events.SUBMIT_BUTTON_PRESSED);
await tick();
form.close();
release();
await tick(30);
check('closing the modal while Save waits cancels it: nothing is submitted', form.submitted.length === 0, form.submitted);

// 4. What is pasted is judged by what the save can keep: the author's draft areas, which core copies into the form's.
form = await open();
paste(form, {'text/html': '<p>x</p><img src="http://x/draftfile.php/5/user/draft/7/mine.png">'});
await tick();
check('an image of this form\'s draft item is its own', toasts.length === 0 && form.text.innerHTML.includes('draft/7/mine.png'), toasts);
paste(form, {'text/html': '<p>x</p><img src="http://x/draftfile.php?file=%2F5%2Fuser%2Fdraft%2F7%2Fslash.png">'});
await tick();
check('also where the site has no slash arguments', toasts.length === 0 && form.text.innerHTML.includes('slash.png'), toasts);
paste(form, {'text/html': '<p>x</p><img src="http://x/draftfile.php/5/user/draft/77/other.png">'});
await tick();
check('and an image of another form\'s draft item, which core copies at save', toasts.length === 0
    && form.text.innerHTML.includes('draft/77/other.png'), toasts);
for (const src of ['http://x/draftfile.php?file=%2F5%2Fuser%2Fdraft%2F77%2Fa.png', 'http://x/draftfile.php/5/user/private/0/a.png', 'https://evil.example/draftfile.php/5/user/draft/7/a.png',
    'http://x/pluginfile.php/9/mod_flexbook/content/7/a.png', 'https://e.example/a.png']) {
    toasts = [];
    paste(form, {'text/html': `<p>x</p><img src="${src}">`});
    await tick();
    check(`${src} is not`, toasts.length === 1 && toasts[0][0] === 'Without their file: 1' && !form.text.innerHTML.includes(src), toasts);
}

// 5. The save's own count of files it did not keep, said once the form is saved. mod_flexbook's listener stops the event.
toasts = [];
form.trigger(events.FORM_SUBMITTED, {id: 1});
await tick();
check('a save that kept every file says nothing', toasts.length === 0, toasts);
const detail = {id: 1, filesnotkept: 2};
form.trigger(events.FORM_SUBMITTED, detail);
await tick();
check('a save that dropped files says how many', toasts.length === 1 && toasts[0][0] === 'Not kept: 2', toasts);
check('and the count stays out of the interaction the page keeps', !('filesnotkept' in detail));
form.close();
form = modalForm();
form.addEventListener(events.FORM_SUBMITTED, (e) => e.stopImmediatePropagation());
new Blocks().onEditFormLoaded(form, null);
await tick(60);
toasts = [];
form.trigger(events.FORM_SUBMITTED, {id: 1, filesnotkept: 1});
await tick();
check('also behind a listener that stops the event, as mod_flexbook\'s does', toasts.length === 1, toasts);
check('no exception was reported', exceptions.length === 0, exceptions.map(String));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
