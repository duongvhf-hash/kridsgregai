(() => {
  const root=document.documentElement;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const selectors=".story-stage,.exp-file-card,.library-card,.exp-spotlight,.release-card,.release-heading,.studio-next,.detail-hero,.detail-section,.example-grid figure,.video-example,.studio-preview,.library-feature";
  const views=[...document.querySelectorAll(".view:not(.chat-view)")];
  const groups=new Map();
  let frame=0;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function collect(view) {
    const cards=[...view.querySelectorAll(selectors)].filter(el=>!el.hidden);
    groups.set(view,cards);
    cards.forEach((el,i)=>{
      el.classList.add("motion-card");
      el.style.setProperty("--card-order",String(i%5));
    });
  }
  function update() {
    frame=0;
    if(reduced.matches || root.dataset.motion==="off" || root.dataset.performance==="low")return;
    const values=[];
    for(const [view,cards] of groups) {
      if(!view.getClientRects().length || getComputedStyle(view).display==="none")continue;
      const bounds=view.getBoundingClientRect();
      const height=bounds.height || 1;
      for(const card of cards) {
        if(!card.getClientRects().length)continue;
        const rect=card.getBoundingClientRect();
        const order=Number(card.style.getPropertyValue("--card-order"))||0;
        const enter=clamp((bounds.bottom-rect.top)/(height*.24)-order*.035,0,1);
        const exit=clamp((rect.bottom-bounds.top)/(height*.18),0,1);
        const amount=Math.min(enter,exit);
        const offset=(1-enter)*22-(1-exit)*14;
        values.push([card,offset, .76+.24*amount]);
      }
    }
    for(const [card,y,opacity] of values) {
      card.style.setProperty("--card-shift",y.toFixed(2)+"px");
      card.style.setProperty("--card-alpha",opacity.toFixed(3));
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  for(const view of views) {
    collect(view);
    view.addEventListener("scroll",schedule,{passive:true});
    let queued=false;
    new MutationObserver(records=>{
      const relevant=records.some(record=>[...record.addedNodes,...record.removedNodes].some(node=>
        node.nodeType===1 && (node.matches?.(selectors) || node.querySelector?.(selectors))));
      if(relevant && !queued) {
        queued=true;requestAnimationFrame(()=>{queued=false;collect(view);schedule();});
      }
    }).observe(view,{childList:true,subtree:true});
    new MutationObserver(schedule).observe(view,{attributes:true,attributeFilter:["style","hidden"]});
  }
  window.addEventListener("resize",schedule,{passive:true});
  reduced.addEventListener("change",schedule);
  new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:["data-motion","data-performance"]});
  schedule();
})();
