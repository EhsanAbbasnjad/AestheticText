function createLetterMenu({onToggle,onReset,onClose}){
  const panel=document.getElementById('letter-menu');
  const heading=document.getElementById('letter-menu-title');
  const items=document.getElementById('letter-menu-options');
  const reset=document.getElementById('letter-menu-reset');
  let trigger;
  let point;
  let buttons=new Map();

  function reposition(){
    const inset=8;
    const gap=10;
    const {clientWidth,clientHeight}=document.documentElement;
    const bounds=panel.getBoundingClientRect();
    const fit=(value,size,limit)=>Math.max(inset,Math.min(value,limit-size-inset));
    const x=point.x+gap+bounds.width+inset<=clientWidth ? point.x+gap : point.x-bounds.width-gap;
    const y=point.y+gap+bounds.height+inset<=clientHeight ? point.y+gap : point.y-bounds.height-gap;
    panel.style.left=fit(x,bounds.width,clientWidth)+'px';
    panel.style.top=fit(y,bounds.height,clientHeight)+'px';
  }

  function update(options){
    const sameOptions=buttons.size===options.length && options.every(option=>buttons.has(option.name));
    if(!sameOptions){
      buttons=new Map();
      items.replaceChildren();
      for(const {name} of options){
        const button=document.createElement('button');
        const check=document.createElement('span');
        check.className='letter-menu-check';
        check.setAttribute('aria-hidden','true');
        button.type='button';
        button.tabIndex=-1;
        button.setAttribute('role','menuitemcheckbox');
        button.append(check,name);
        button.addEventListener('click',()=>onToggle(name));
        items.append(button);
        buttons.set(name,button);
      }
    }
    for(const {name,enabled} of options){
      buttons.get(name).setAttribute('aria-checked',String(Boolean(enabled)));
    }
  }

  function open({clientX,clientY,title,options,returnFocus}){
    if(trigger?.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded','false');
    trigger=returnFocus;
    if(trigger?.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded','true');
    point={x:clientX,y:clientY};
    heading.textContent=title;
    update(options);
    panel.hidden=false;
    reposition();
    (buttons.values().next().value || reset).focus({preventScroll:true});
  }

  function close({restoreFocus=true}={}){
    if(panel.hidden) return;
    panel.hidden=true;
    if(trigger?.hasAttribute('aria-expanded')) trigger.setAttribute('aria-expanded','false');
    if(restoreFocus && trigger?.isConnected) trigger.focus({preventScroll:true});
    trigger=null;
    onClose?.();
  }

  reset.addEventListener('click',()=>onReset());
  panel.addEventListener('contextmenu',event=>event.preventDefault());
  panel.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if(event.key==='Tab'){
      close();
      return;
    }
    const rows=[...buttons.values(),reset];
    const current=rows.indexOf(document.activeElement);
    const next={
      ArrowDown:(current+1)%rows.length,
      ArrowUp:(current+rows.length-1)%rows.length,
      Home:0,
      End:rows.length-1
    }[event.key];
    if(next===undefined) return;
    event.preventDefault();
    rows[next].focus();
  });
  document.addEventListener('pointerdown',event=>{
    if(!panel.hidden && !panel.contains(event.target)) close({restoreFocus:false});
  });
  window.addEventListener('resize',()=>{if(!panel.hidden) reposition();});

  return {open,update,close,isOpen:()=>!panel.hidden};
}
