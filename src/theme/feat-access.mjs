// feat-access.mjs - the accessibility button (bottom left, every page) and its panel: larger text, higher contrast,
// underlined links, no motion. The choices are kept in this browser and applied in <head> before the first paint.
//   <html data-a11y-text="1|2" data-a11y-contrast="bw|dark" data-a11y-links data-a11y-motion>
// feat-access.css draws what those attributes mean, access.js keeps the choices and the button's place. The value of
// data-a11y-contrast is the colour theme: the side panels are white in one look and black in the other.
import { esc, attrs, linkAttrs } from './util.mjs';
import { icon } from './shell.mjs';

const KEY = 'highgrade-blaze-v4-accessibility'; // JSON, only what is on: {"text":2,"contrast":true,"links":true,"motion":true}
const live = (ctx) => !!(ctx.features && ctx.features.access && ctx.features.access.on);

// window.hgAccess: get() reads the kept choices (anything odd counts as off), put(choices) writes them on <html>. With motion
// off, a film that starts by itself before access.js has pressed its pause button is paused right away
export function prePaint(ctx) {
  if (!live(ctx)) return '';
  const look = ctx.site.theme === 'bw' ? 'bw' : 'dark';
  return `window.hgAccess=(function(d,r){function get(){var c;try{c=JSON.parse(localStorage.getItem('${KEY}'))}catch(e){}c=c||{};return{text:c.text===1||c.text===2?c.text:0,contrast:c.contrast===true,links:c.links===true,motion:c.motion===true}}`
    + `function put(c){[['text',c.text],['contrast',c.contrast&&'${look}'],['links',c.links],['motion',c.motion]].forEach(function(a){if(a[1])r.setAttribute('data-a11y-'+a[0],a[1]===true?'':a[1]);else r.removeAttribute('data-a11y-'+a[0])})}`
    + `var c=get(),me={key:'${KEY}',get:get,put:put};put(c);if(c.motion)d.addEventListener('play',function(e){if(!me.ready)e.target.pause()},true);return me})(document,document.documentElement);`;
}

// the person in a circle, drawn for the button's own 48px
const SYMBOL = '<svg class="a11y-btn__s" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="18.6"/><circle class="a11y-btn__h" cx="24" cy="14.6" r="3.1"/><path class="a11y-btn__m" d="M14.8 20.3c2.4.8 4.9 1.4 7.4 1.6h3.6c2.5-.2 5-.8 7.4-1.6M19.4 35.4l2.8-7.6M28.6 35.4l-2.8-7.6"/><path class="a11y-btn__m a11y-btn__h" d="M22.2 21.9h3.6v6h-3.6z"/></svg>';

const SIZES = ['Normal', 'Larger', 'Largest'];
const SWITCHES = [
  ['contrast', 'Higher contrast', 'Full black and white, solid backgrounds'],
  ['links', 'Underline links', 'A line under every link'],
  ['motion', 'Stop motion', 'Films, sliders and effects stand still', 'Your device already stops motion here'],
];

// the button is hidden until access.js has found its place: without scripts it could not open anything
export function accessPanel(ctx) {
  const tel = ctx.site.contact.phone;
  return `<button class="a11y-btn" type="button" data-open="m-access" aria-haspopup="dialog" title="Accessibility options" hidden>${SYMBOL}<span class="sr-only">Accessibility options</span></button>
<dialog class="m-panel m-panel--left" id="m-access" aria-labelledby="m-access-h">
<div class="m-panel__head"><h2 class="m-panel__h" id="m-access-h">Accessibility</h2><button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close accessibility options</span></button></div>
<div class="m-panel__body">
<fieldset class="a11y-size"><legend class="a11y-size__h">Text size</legend>
<div class="a11y-size__row">
${SIZES.map((l, i) => `<label class="a11y-size__o"><input type="radio" name="a11y-text" value="${i}" autocomplete="off"${i ? '' : ' checked'}><span class="a11y-size__t"><span class="a11y-size__a" aria-hidden="true">Aa</span> <span>${esc(l)}</span></span></label>`).join('\n')}
</div>
</fieldset>
${SWITCHES.map(([k, l, d, calm]) => `<button class="a11y-switch" type="button" role="switch" aria-checked="false" aria-labelledby="a11y-${k}-l" aria-describedby="a11y-${k}-d" data-a11y-set="${k}"><span class="a11y-switch__t"><span class="a11y-switch__l" id="a11y-${k}-l">${esc(l)}</span><span class="a11y-switch__d" id="a11y-${k}-d"${attrs({ 'data-calm': calm })}>${esc(d)}</span></span><span class="a11y-switch__k" aria-hidden="true">${icon('check')}</span></button>`).join('\n')}
<p class="a11y-help"><span>Need a hand? Call the store.</span> <a${linkAttrs('tel:' + tel.tel)}>${icon('phone')}<span>${esc(tel.display)}</span></a></p>
</div>
<div class="m-panel__foot">
<button class="btn btn--ghost" type="button" data-a11y-reset>Reset</button>
<p class="a11y-kept">Your choices are kept in this browser.</p>
<p class="sr-only" role="status" data-a11y-said data-words="Everything is back to normal."></p>
</div>
</dialog>`;
}
