// Headless checks of the learner page's entrance animations (docs/PLAN-v5.md, D11): local_ivblocks/animate arms a content
// root only when motion is welcome and IntersectionObserver exists, shows a block once when it enters the viewport, and
// arms a root once; styles.css hides a block only under the armed class. It loads amd/build under jsdom with a stubbed
// IntersectionObserver and matchMedia, so run `mdl grunt` after an amd/src edit. Run: tests/js/run.sh animate.
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const root = new URL('../../', import.meta.url).pathname;
const dom = new JSDOM('<!doctype html><html><body></body></html>', {pretendToBeVisual: true});
globalThis.window = dom.window;
globalThis.document = dom.window.document;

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

// The module, through the same small AMD loader as the other harnesses.
const load = (name) => {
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
    return value;
};
const {init} = load('local_ivblocks/animate');

// The stubs: an observer that records what it watches and lets the check deliver entries; a media query list whose
// answer the check sets.
const observers = [];
class StubObserver {
    constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        this.watched = new Set();
        this.unobserved = [];
        this.disconnected = false;
        observers.push(this);
    }
    observe(target) {
        this.watched.add(target);
    }
    unobserve(target) {
        this.watched.delete(target);
        this.unobserved.push(target);
    }
    disconnect() {
        this.watched.clear();
        this.disconnected = true;
    }
    deliver(...entries) {
        this.callback(entries.map(([target, isIntersecting]) => ({target, isIntersecting})), this);
    }
}
let reduced = false;
const queries = [];
const setUp = ({observer = true, media = true} = {}) => {
    observers.length = 0;
    queries.length = 0;
    window.IntersectionObserver = observer ? StubObserver : undefined;
    window.matchMedia = media ? (query) => {
        queries.push(query);
        return {matches: reduced && query === '(prefers-reduced-motion: reduce)', media: query};
    } : undefined;
};

// A content root as the server draws it: an animated paragraph, a plain one, and a grid whose second card is animated.
const page = () => {
    document.body.innerHTML = '<div class="local-ivblocks-content p-3">'
        + '<div class="local-ivblocks-anim local-ivblocks-anim-fade"><p>One</p></div>'
        + '<p>Plain</p>'
        + '<div class="local-ivblocks-flipcards"><details class="local-ivblocks-flipcard"><summary>A</summary></details>'
        + '<details class="local-ivblocks-flipcard local-ivblocks-anim local-ivblocks-anim-zoom"><summary>B</summary></details>'
        + '</div></div>';
    const content = document.querySelector('.local-ivblocks-content');
    return {content, blocks: [...content.querySelectorAll('.local-ivblocks-anim')]};
};
const armed = (content) => content.classList.contains('local-ivblocks-anim-armed');
const shown = (block) => block.classList.contains('local-ivblocks-anim-in');

// 1. Armed, shown on entering the viewport, then no longer watched.
setUp();
reduced = false;
let {content, blocks} = page();
check('init arms a root with animated blocks', init(content) === true && armed(content));
check('the reduced-motion query was asked', queries.includes('(prefers-reduced-motion: reduce)'), queries);
const [observer] = observers;
check('one observer, at a threshold of 0.15, watching each animated block', observers.length === 1
    && observer.options.threshold === 0.15 && observer.watched.size === 2 && blocks.every((b) => observer.watched.has(b)));
check('nothing is shown before the observer reports', blocks.every((b) => !shown(b)));
observer.deliver([blocks[0], false], [blocks[1], false]);
check('a block outside the viewport stays waiting', blocks.every((b) => !shown(b)) && observer.watched.size === 2);
observer.deliver([blocks[1], true]);
check('a block entering the viewport is shown', shown(blocks[1]) && !shown(blocks[0]));
check('and is no longer watched, so scrolling back never replays it', !observer.watched.has(blocks[1])
    && observer.unobserved.includes(blocks[1]) && !observer.disconnected);
observer.deliver([blocks[0], true]);
check('the observer lets go once every block was shown', shown(blocks[0]) && observer.disconnected);

// 2. A block already in view when the root is armed: the observer's first report shows it at once.
setUp();
({content, blocks} = page());
init(content);
observers[0].deliver([blocks[0], true], [blocks[1], false]);
check('a block in view at arming time is shown on the first report', shown(blocks[0]) && !shown(blocks[1]));

// 3. Init is idempotent on a root.
check('a second init on the same root does nothing', init(content) === false && observers.length === 1);

// 4. No arming under reduced motion.
setUp();
reduced = true;
({content, blocks} = page());
check('under reduced motion the root is not armed and nothing is watched', init(content) === false && !armed(content)
    && observers.length === 0);
reduced = false;

// 5. No arming without IntersectionObserver; matchMedia missing is not reduced motion.
setUp({observer: false});
({content} = page());
check('without IntersectionObserver the root is not armed', init(content) === false && !armed(content));
setUp({media: false});
({content} = page());
check('without matchMedia it arms as usual', init(content) === true && armed(content));

// 6. A root without animated blocks, or none at all, is left alone.
setUp();
document.body.innerHTML = '<div class="local-ivblocks-content"><p>Plain</p></div>';
content = document.querySelector('.local-ivblocks-content');
check('a root with nothing animated is not armed', init(content) === false && !armed(content) && observers.length === 0);
check('no root, no error', init(null) === false);

// 7. The stylesheet hides an animated block only under the armed class, and reduced motion undoes it.
const css = readFileSync(`${root}styles.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({selector: m[1].trim(), body: m[2]}));
const hiding = rules.filter((r) => r.selector.includes('local-ivblocks-anim') && /opacity:\s*0;|transform:\s*(?!none)\S/.test(r.body));
check('the rules that hide or move an animated block', hiding.length === 4, hiding.map((r) => r.selector));
check('each one applies under the armed class, before the block is shown', hiding.every((r) => r.selector.split(',')
    .every((s) => s.includes('.local-ivblocks-content.local-ivblocks-anim-armed') && s.includes(':not(.local-ivblocks-anim-in)'))),
    hiding.map((r) => r.selector));
const motion = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
check('under reduced motion an armed block shows at rest, with no transition', /opacity:\s*1;/.test(motion)
    && /transform:\s*none;/.test(motion) && /transition:\s*none;/.test(motion) && motion.includes('local-ivblocks-anim-armed'));
check('the motion lasts 600 ms, eased out', /\.local-ivblocks-anim-armed \.local-ivblocks-anim \{\s*transition: opacity 600ms ease-out, transform 600ms ease-out;/
    .test(css));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
