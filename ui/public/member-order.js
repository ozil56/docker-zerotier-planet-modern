'use strict';
(() => {
  const table = document.querySelector('#members + form table[data-member-order]');
  if (!table) return;
  const scroller = table.closest('form');
  const buttons = Array.from(table.querySelectorAll('[data-sort-field]'));
  const status = scroller.querySelector('[role=status]');
  const rows = Array.from(table.rows).slice(1).map(row => ({
    row, input:row.querySelector('input.text'), ip:row.dataset.ipKey || ''
  }));
  const collator = new Intl.Collator('zh-CN-u-co-pinyin',{numeric:true, sensitivity:'base'});
  const lexical = (a,b) => a<b ? -1 : a>b ? 1 : 0;
  let mode = table.dataset.memberOrder;
  let saving = false;

  function next(field) {
    if (mode===field+'-desc') return 'default';
    return field+(mode===field+'-asc'?'-desc':'-asc');
  }
  function show(value) {
    mode=value;
    table.dataset.memberOrder=mode;
    const [field,dir]=mode.split('-');
    const ordered=rows.slice();
    if (field!=='default') {
      for (const r of ordered) r.key=field==='ip'?r.ip:r.input.value.trim();
      ordered.sort((a,b)=>{
        if (!a.key !== !b.key) return a.key ? -1 : 1;
        const delta=field==='ip'?lexical(a.key,b.key):collator.compare(a.key,b.key);
        return (dir==='desc'?-delta:delta) || lexical(a.input.name,b.input.name);
      });
    }
    const x=scroller.scrollLeft;
    // Move existing rows so names, pending edits and event handlers stay attached.
    const tbody=table.tBodies[0];
    if (ordered.some((r,i)=>r.row!==table.rows[i+1])) {
      const fragment=document.createDocumentFragment();
      for(const r of ordered) fragment.appendChild(r.row);
      tbody.appendChild(fragment);
      scroller.scrollLeft=x;
    }
    for (const button of buttons) {
      const col=button.dataset.sortField;
      const active=col===field;
      const target=next(col);
      const action=target==='default'?'恢复默认顺序':target.endsWith('asc')?'升序排列':'降序排列';
      button.title=action;
      button.setAttribute('aria-label',button.querySelector('.sort-title').textContent+'，'+action);
      button.closest('td').setAttribute('aria-sort',active?(dir==='asc'?'ascending':'descending'):'none');
      button.querySelector('.sort-arrow').textContent=active?(dir==='asc'?'↑':'↓'):'↕';
    }
  }
  show(mode);
  for (const button of buttons) {
    button.addEventListener('click',async()=>{
      if (saving) return;
      saving=true;
      const before=mode;
      const target=next(button.dataset.sortField);
      show(target);
      status.textContent='';
      table.setAttribute('aria-busy','true');
      try {
        const response=await fetch(table.dataset.orderUrl,{
          method:'POST',credentials:'same-origin',redirect:'error',
          headers:{'X-CSRF-Token':scroller.elements._csrf.value},
          body:new URLSearchParams({order:target}),
          keepalive:true
        });
        if (response.status!==204) throw Error('Order not saved');
      } catch {
        show(before);
        status.textContent='排序未保存，请刷新后重试。';
      } finally {
        table.removeAttribute('aria-busy');
        saving=false;
      }
    });
  }
})();
