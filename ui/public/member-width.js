'use strict';
(() => {
  const form = document.querySelector('#members + form');
  if (!form) return;
  const fields = Array.from(form.querySelectorAll('input.form-control.text'));
  if (!fields.length) return;
  const saved = new Map(fields.map(input => [input, input.defaultValue]));
  const phone = matchMedia('(max-width: 767.98px), (pointer: coarse) and (orientation: landscape) and (max-width: 960px) and (max-height: 540px)');
  let frame = 0;
  let widest = 0;
  let dirty = true;
  let lastFont = '';
  function measure(font) {
    // One off-screen layout pass with the input's font, including its fallback fonts.
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0 auto auto 0;overflow:hidden;width:0;height:0;contain:strict;visibility:hidden;pointer-events:none;white-space:pre';
    for (const prop of ['fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontKerning','letterSpacing','wordSpacing','textTransform','textSizeAdjust','webkitTextSizeAdjust']) {
      if (font[prop]) box.style[prop] = font[prop];
    }
    for (const name of new Set(saved.values())) {
      if (!name) continue;
      const item = document.createElement('span');
      item.style.display = 'inline-block';
      item.textContent = name;
      box.appendChild(item);
    }
    document.body.appendChild(box);
    let max = 0;
    for (const item of box.children) max = Math.max(max, item.getBoundingClientRect().width);
    box.remove();
    return Math.ceil(max);
  }
  function fit() {
    frame = 0;
    const style = getComputedStyle(fields[0]);
    const fontKey = [style.fontFamily,style.fontSize,style.fontWeight,style.letterSpacing].join('|');
    if (dirty || fontKey!==lastFont) {
      widest = measure(style);
      lastFont = fontKey;
      dirty = false;
    }
    const mobile = phone.matches;
    const min = mobile ? 80 : 104;
    // The sticky cell includes 4px padding on each side and a 1px divider.
    const cap = mobile ? Math.floor(form.clientWidth * .45) - 9 : 320;
    const size = Math.max(min, Math.min(widest + (mobile ? 10 : 12), cap));
    if (form.style.getPropertyValue('--name-width')!==size+'px')
      form.style.setProperty('--name-width', size+'px');
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(fit);
  }
  form.addEventListener('member-name-saved', e => {
    if (!saved.has(e.target)) return;
    saved.set(e.target, e.detail);
    e.target.title = e.detail;
    dirty = true;
    schedule();
  });
  fit();
  if (window.ResizeObserver) new ResizeObserver(schedule).observe(form);
  window.addEventListener('resize',schedule,{passive:true});
  if (phone.addEventListener) phone.addEventListener('change',schedule);
  if (document.fonts) document.fonts.ready.then(()=>{dirty=true;schedule();});
})();
