(() => {
  const stage = document.querySelector('.overture');
  const presets = [...stage.querySelectorAll('.preset')];
  const work = document.querySelector('#featured-link');
  const caption = document.querySelector('.field-label');
  const proof = document.createElement('img');
  proof.alt = ''; proof.className = 'active-proof';
  work.prepend(proof);
  function select(index) {
    const preset = presets[index];
    stage.dataset.edition = String(index);
    for (const link of presets) {
      const selected = link === preset;
      link.dataset.selected = String(selected);
      link.setAttribute('aria-pressed',String(selected));
    }
    work.href = preset.dataset.work;
    proof.src = preset.querySelector('img').src;
    work.replaceChildren(proof,document.createTextNode(preset.dataset.name+' '));
    const arrow = document.createElement('span');
    arrow.textContent='↗'; arrow.setAttribute('aria-hidden','true');work.append(arrow);
    stage.dispatchEvent(new CustomEvent('signalchange',{detail:index}));
    caption.dataset.edition=String(index);
  }
  presets.forEach((preset,index)=>{
    preset.setAttribute('role','button');
    preset.setAttribute('aria-label',preset.innerText.trim().replace(/\s+/g,' ')+' 대표 작품 미리보기');
    preset.addEventListener('focus',()=>select(index));
    preset.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch') select(index);});
    preset.addEventListener('click',event=>{
      if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
      event.preventDefault();select(index);
    });
    preset.addEventListener('keydown',event=>{
      if(event.key===' '){event.preventDefault();select(index);}
      const dir={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[event.key];
      if(dir){event.preventDefault();presets[(index+dir+presets.length)%presets.length].focus();}
    });
  });
  select(0);

  const layout=document.querySelector('.case-layout');
  const stories=[...layout.querySelectorAll('.case-story')];
  const prints=[...layout.querySelectorAll('.projection-pile .print')];
  const wide=matchMedia('(min-width:821px)');
  let pending=false, inView=false;
  function project() {
    pending=false;
    if(!wide.matches) return;
    const aim=innerHeight*.54;
    let current=0;
    stories.forEach((story,i)=>{if(story.getBoundingClientRect().top<=aim) current=i;});
    prints.forEach((print,i)=>print.classList.toggle('live',i===current));
    const rect=layout.getBoundingClientRect();
    layout.style.setProperty('--read',Math.max(0,Math.min(1,(aim-rect.top)/rect.height)).toFixed(4));
  }
  function requestProject() {
    if(!pending && wide.matches){pending=true;requestAnimationFrame(project);}
  }
  new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)requestProject();}).observe(layout);
  addEventListener('scroll',()=>{if(inView)requestProject();},{passive:true});
  addEventListener('resize',requestProject,{passive:true});
  document.documentElement.classList.add('exhibit-ready');project();

  const filters=document.querySelector('.filters');
  const rows=[...document.querySelectorAll('.index-row')];
  filters.hidden=false;
  filters.addEventListener('click',event=>{
    const button=event.target.closest('button[data-filter]');
    if(!button)return;
    for(const control of filters.querySelectorAll('button')) control.setAttribute('aria-pressed',String(control===button));
    for(const row of rows) row.hidden=!!button.dataset.filter && row.dataset.group!==button.dataset.filter;
    document.querySelector('.index-count').textContent=button.textContent+' '+rows.filter(row=>!row.hidden).length+'개';
  });
  const list=document.querySelector('.index-list');
  list.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    const row=event.target.closest('.index-row');if(!row)return;
    const rect=row.getBoundingClientRect();
    row.style.setProperty('--peek',Math.min(83,Math.max(30,100*(event.clientX-rect.left)/rect.width))+'%');
  });
})();
