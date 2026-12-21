(() => {
  const root=document.documentElement;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const views=[...document.querySelectorAll(".view")];
  const words=new WeakMap(), observers=new Map();
  const selectors="h1,h2,h3,.prism-copy p,.story-heading p,.scene-copy p,.spot-copy p,.release-card p,.file-card-copy p,.library-heading > p,.studio-next p,.detail-heading p";
  const enabled=()=>!reduced.matches && root.dataset.motion!=="off";
  function split(el) {
    if(el.closest(".chat-view,.scene-art,.spot-art,pre,code,button,textarea,svg"))return;
    if(words.get(el)===el.textContent)return;
    el.classList.remove("kin-visible");
    if(/^H[1-6]$/.test(el.tagName)) {
      const label=el.cloneNode(true);
      label.querySelectorAll("br").forEach(br=>br.replaceWith(document.createTextNode(" ")));
      el.setAttribute("aria-label",label.textContent.replace(/\s+/g," ").trim());
    }
    el.querySelectorAll(".kin-word").forEach(span=>span.replaceWith(document.createTextNode(span.textContent)));
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{
      acceptNode(node){return node.textContent.trim() && !node.parentElement.closest("svg,script,style,code") ?
        NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;}
    });
    const nodes=[]; while(walker.nextNode())nodes.push(walker.currentNode);
    let index=0;
    nodes.forEach(node=>{
      const fragment=document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part=>{
        if(!part)return;
        if(/^\s+$/.test(part)) fragment.append(document.createTextNode(part));
        else {
          const span=document.createElement("span"); span.className="kin-word"; span.textContent=part;
          span.style.setProperty("--word-delay",Math.min(index++,16)*28+"ms"); fragment.append(span);
        }
      });
      node.replaceWith(fragment);
    });
    words.set(el,el.textContent);
    el.classList.add("kin-text");
    if(!enabled() || !("IntersectionObserver" in window)) el.classList.add("kin-visible");
    else {
      const view=el.closest(".view");
      const observer=observers.get(view);
      observer?.unobserve(el); observer?.observe(el);
    }
  }
  views.filter(view=>!view.classList.contains("chat-view")).forEach(view=>{
    if("IntersectionObserver" in window) {
      const observer=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          const el=entry.target;
          if(!enabled()) {el.classList.add("kin-visible");return;}
          const bounds=entry.boundingClientRect, top=entry.rootBounds?.top ?? 0;
          el.dataset.kinExit=bounds.bottom<top ? "above" : "below";
          el.classList.toggle("kin-visible",entry.isIntersecting);
        });
      },{root:view,threshold:0,rootMargin:"0px 0px -3% 0px"});
      observers.set(view,observer);
    }
    view.querySelectorAll(selectors).forEach(split);
    let queued=false;
    const changes=new MutationObserver(()=>{
      if(queued)return; queued=true;
      requestAnimationFrame(()=>{queued=false;view.querySelectorAll(selectors).forEach(split);});
    });
    changes.observe(view,{childList:true,subtree:true,characterData:true});
  });
  function refresh(){
    views.forEach(view=>view.querySelectorAll(".kin-text").forEach(el=>{
      if(!enabled())el.classList.add("kin-visible");
      else observers.get(view)?.observe(el);
    }));
  }
  reduced.addEventListener("change",refresh);
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:["data-motion"]});
  const fine=matchMedia("(pointer:fine)");
  document.addEventListener("pointermove",event=>{
    if(!fine.matches || !enabled() || event.pointerType!=="mouse")return;
    const card=event.target.closest(".exp-file-card,.library-card,.release-card,.story-stage");
    if(!card)return;
    const r=card.getBoundingClientRect();
    card.style.setProperty("--kin-x",((event.clientX-r.left)/r.width-.5)*5+"deg");
    card.style.setProperty("--kin-y",((event.clientY-r.top)/r.height-.5)*-5+"deg");
  },{passive:true});
  document.addEventListener("pointerout",event=>{
    const card=event.target.closest?.(".exp-file-card,.library-card,.release-card,.story-stage");
    if(card && (!(event.relatedTarget instanceof Node) || !card.contains(event.relatedTarget))) {
      card.style.removeProperty("--kin-x");card.style.removeProperty("--kin-y");
    }
  },{passive:true});
})();
