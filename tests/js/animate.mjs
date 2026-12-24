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

// The stubs: an observer that reports as a browser does, when a target crosses its threshold and once when it starts
// watching; one that reports sizes; a media query list whose answer the check sets.
const observers = [];
const ratios = new Map();
class StubObserver {
    constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        this.watched = new Map();
        observers.push(this);
    }
    observe(target) {
        this.watched.set(target, null);
    }
    unobserve(target) {
        this.watched.delete(target);
    }
    disconnect() {
        this.watched.clear();
    }
    report() {
        [...this.watched].forEach(([target, before]) => {
            const ratio = ratios.get(target) || 0;
            const isIntersecting = ratio > 0 && ratio >= this.options.threshold;
            if (isIntersecting !== before && this.watched.has(target)) {
                this.watched.set(target, isIntersecting);
                this.callback([{target, isIntersecting, intersectionRatio: ratio}], this);
            }
        });
    }
}
const sizers = [];
class StubSizes {
    constructor(callback) {
        this.callback = callback;
        this.watched = new Set();
        sizers.push(this);
    }
    observe(target) {
        this.watched.add(target);
    }
    disconnect() {
        this.watched.clear();
    }
}
// A scroll: how much of each block shows, then the browser's reports.
const scroll = (...pairs) => {
    pairs.forEach(([block, ratio]) => ratios.set(block, ratio));
    [...observers].forEach((observer) => observer.report());
};
const watching = (block) => observers.filter((observer) => observer.watched.has(block));
// A layout, which jsdom has none of: a block's height, and a scroller's visible height.
const height = (element, name, value) => Object.defineProperty(element, name, {value, configurable: true});
let reduced = false;
const queries = [];
const setUp = ({observer = true, media = true} = {}) => {
    observers.length = 0;
    sizers.length = 0;
    ratios.clear();
    queries.length = 0;
    window.ResizeObserver = StubSizes;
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
check('each animated block is watched, at a threshold of 0.15', blocks.every((block) => watching(block).length === 1
    && watching(block)[0].options.threshold === 0.15));
check('nothing is shown before the observer reports', blocks.every((b) => !shown(b)));
scroll([blocks[0], 0], [blocks[1], 0.1]);
check('a block outside the viewport, or barely in it, stays waiting', blocks.every((b) => !shown(b) && watching(b).length === 1));
scroll([blocks[1], 0.2]);
check('a block entering the viewport is shown', shown(blocks[1]) && !shown(blocks[0]));
check('and is no longer watched, so scrolling back never replays it', watching(blocks[1]).length === 0
    && watching(blocks[0]).length === 1);
scroll([blocks[0], 1]);
check('nothing is watched once every block was shown', shown(blocks[0]) && observers.every((o) => o.watched.size === 0)
    && sizers.every((o) => o.watched.size === 0));

// 2. A block already in view when the root is armed: the observer's first report shows it at once.
setUp();
({content, blocks} = page());
init(content);
scroll([blocks[0], 1], [blocks[1], 0]);
check('a block in view at arming time is shown on the first report', shown(blocks[0]) && !shown(blocks[1]));

// 2b. A block so tall that 15% of it never shows at once: it plays when 15% of what can show of it does.
setUp();
({content, blocks} = page());
document.body.style.overflowY = 'auto';
height(document.body, 'clientHeight', 600);
height(blocks[0], 'offsetHeight', 9000);
height(blocks[1], 'offsetHeight', 300);
init(content);
scroll([blocks[0], 80 / 9000], [blocks[1], 0.1]);
check('a tall block waits while only its first pixels show', blocks.every((b) => !shown(b)));
scroll([blocks[0], 600 / 9000]);
check('a block fifteen times the scroller is shown once it fills it', shown(blocks[0]));
check('a block that fits keeps the threshold of 0.15', !shown(blocks[1]) && watching(blocks[1]).length === 1
    && watching(blocks[1])[0].options.threshold === 0.15);
// It grows while it waits, as its images load.
height(blocks[1], 'offsetHeight', 12000);
sizers.filter((o) => o.watched.has(blocks[1])).forEach((o) => o.callback([], o));
scroll([blocks[1], 300 / 12000]);
check('a block that grew past the scroller meanwhile is shown too', shown(blocks[1]));
document.body.style.overflowY = '';
delete document.body.clientHeight;

// 2c. Without a scroller of its own the window is the measure.
setUp();
({content, blocks} = page());
height(blocks[0], 'offsetHeight', window.innerHeight * 20);
init(content);
scroll([blocks[0], 1 / 20]);
check('on a plain page the window\'s height is what a tall block is measured by', shown(blocks[0]) && !shown(blocks[1]));

// 3. Init is idempotent on a root.
const before = observers.length;
check('a second init on the same root does nothing', init(content) === false && observers.length === before);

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
