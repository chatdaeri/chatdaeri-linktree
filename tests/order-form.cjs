// Local DOM simulation: no production requests or customer records are used.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {load} = require('cheerio');
const html = fs.readFileSync('gyul/index.html', 'utf8');
async function setup() {
  const $ = load(html), wrappers = new Map(), calls = [];
  let active;
  function wrap(node) {
    if (!node) return null;
    if (wrappers.has(node)) return wrappers.get(node);
    const e = {
      node, value: $(node).attr('value') || '', hidden: $(node).is('[hidden]'),
      disabled: $(node).is('[disabled]'), required: $(node).is('[required]'),
      checked: false, tabIndex: 0, handlers: {}, selectionStart: 0,
      get dataset() { return {mode: $(node).attr('data-mode'), photoIndex: $(node).attr('data-photo-index'), photoStep: $(node).attr('data-photo-step')}; },
      get parentElement() { return wrap(node.parent); },
      get textContent() { return $(node).text(); },
      set textContent(v) { $(node).text(v); },
      getAttribute(k) { return $(node).attr(k); },
      setAttribute(k,v) { $(node).attr(k,v); },
      removeAttribute(k) { $(node).removeAttr(k); },
      querySelector(s) { return wrap($(node).find(s)[0]); },
      append(child) { $(node).append(child.node); },
      addEventListener(type, fn, opts) { (e.handlers[type] ||= []).push({fn, once: opts?.once}); },
      async fire(type, fields = {}) {
        const handlers = [...(e.handlers[type] || [])];
        e.handlers[type] = (e.handlers[type] || []).filter(h => !h.once);
        for (const h of handlers) await h.fn({preventDefault(){}, ...fields});
      },
      click() { return e.fire('click'); },
      focus() { active = e; },
      setSelectionRange(start) { e.selectionStart = start; },
      showModal() { e.open = true; queueMicrotask(() => { e.returnValue = 'accept'; e.open = false; e.fire('close'); }); },
      reset() { for (const n of $(node).find('input')) {const w=wrap(n); w.value=''; w.checked=false;} },
      elements: {namedItem(name) { return wrap($(node).find(`[name="${name}"]`)[0]); }},
    };
    wrappers.set(node,e); return e;
  }
  const document = {
    querySelector: s => wrap($(s)[0]), querySelectorAll: s => $(s).toArray().map(wrap),
    getElementById: id => wrap($('#'+id)[0]),
  };
  class FormData {
    constructor(form) {
      this.values=[];
      for (const n of $(form.node).find('input[name]')) {
        const input=wrap(n);
        if (input.disabled || $(n).parents('fieldset').toArray().some(n => wrap(n).disabled)) continue;
        if ($(n).attr('type') === 'checkbox' && !input.checked) continue;
        this.values.push([$(n).attr('name'), input.value]);
      }
    }
    [Symbol.iterator]() { return this.values[Symbol.iterator](); }
  }
  const context = vm.createContext({document, FormData, crypto: require('node:crypto').webcrypto, AbortSignal, setTimeout, clearTimeout,
    fetch: async (url, options) => {const payload=JSON.parse(options.body); calls.push(payload); return {json: async()=>({result: payload.action ? 'valid_code':'accepted'})};},
  });
  vm.runInContext(fs.readFileSync('gyul/gift.js','utf8'), context);
  return {get:s=>document.querySelector(s), calls, active:()=>active};
}
(async()=>{
  let t=await setup(), g=t.get;
  assert(g('#orderer-fields').hidden && g('#orderer-fields').disabled);
  await g('#order-tab').click();
  assert(!g('#orderer-fields').hidden && !g('#orderer-fields').disabled);
  assert(!g('#recipient-heading').hidden);
  g('#orderer-name').value='주문하는사람'; g('#orderer-phone').value='01033334444';
  await g('#orderer-phone').fire('input',{inputType:'insertText'});
  assert.equal(g('#orderer-phone').value,'010-3333-4444');
  g('#recipient').value='받는사람'; g('#phone').value='01011112222';
  g('#postal-code').value='12345'; g('#road-address').value='테스트시 테스트로 123';
  g('#address-detail').value='101호'; g('#deposit').checked=true;
  await g('#plus').click(); assert(!g('#deposit').checked); g('#deposit').checked=true;
  await g('#gift-form').fire('submit');
  const payload=t.calls[0];
  assert.equal(payload.ordererName,'주문하는사람'); assert.equal(payload.ordererPhone,'01033334444');
  assert.equal(payload.name,'받는사람'); assert.equal(payload.phone,'01011112222');
  assert.equal(payload.quantity,2); assert.equal(payload.mode,'order'); assert.equal(payload.consent,true);
  assert(!g('#success').hidden && g('#gift-form').hidden);
  console.log('PASS: separate orderer/recipient submission, phone formatting, quantity and success state');

  t=await setup(); g=t.get; await g('#order-tab').click();
  g('#orderer-name').value='김'; g('#orderer-phone').value='01033334444';
  await g('#gift-form').fire('submit'); assert.equal(t.calls.length,0); assert.equal(t.active(),g('#orderer-name'));
  g('#orderer-name').value='주문자'; g('#orderer-phone').value='123';
  await g('#gift-form').fire('submit'); assert.equal(t.calls.length,0); assert.equal(t.active(),g('#orderer-phone'));
  console.log('PASS: invalid orderer details block submission');

  await g('#gift-tab').click(); assert(g('#orderer-fields').disabled && g('#orderer-fields').hidden);
  g('#gift-code').value='TEST'; await g('#code-form').fire('submit');
  g('#recipient').value='선물받는사람'; g('#phone').value='01011112222';
  g('#postal-code').value='12345'; g('#road-address').value='테스트시 테스트로 123';
  await g('#gift-form').fire('submit');
  const gift=t.calls[1]; assert.equal(gift.mode,'gift'); assert.equal(gift.code,'TEST');
  assert(!('ordererName' in gift) && !('ordererPhone' in gift));
  assert(!g('#success').hidden);
  console.log('PASS: gift flow remains independent of orderer fields');
})().catch(error=>{console.error(error);process.exitCode=1;});
