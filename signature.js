(() => {
  const hero=document.querySelector(".experience-hero");
  if(!hero)return;
  hero.classList.add("signature-stage");
  const title=hero.querySelector("h1");
  title.innerHTML='Ideas in<br><em>motion.</em>';
  hero.querySelector(".prism-copy p").textContent="A creative workspace for thinking, building and making with Greg.";
  hero.querySelector(".prism-eyebrow").innerHTML='<span class="prism-dot"></span> GREG AI <i></i> INTERACTIVE STUDIO';
  const art=hero.querySelector(".prism-art");
  const panel=document.createElement("div");
  panel.className="form-selector";
  panel.innerHTML='<span class="form-caption">FORM INDEX</span><div role="group" aria-label="Select sculpture"></div>';
  const group=panel.querySelector("[role=group]");
  const forms=[["ribbon","Ribbon"],["language","Knot"],["image","Orbit"]];
  forms.forEach(([key,label],i)=>{
    const b=document.createElement("button");
    b.type="button"; b.textContent="0"+(i+1)+" "+label;
    b.setAttribute("aria-pressed",String(i===0)); group.append(b);
    b.addEventListener("click",()=>{
      if(b.getAttribute("aria-pressed")==="true")return;
      group.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
      art.dispatchEvent(new CustomEvent("greg:form",{detail:key}));
    });
  });
  hero.append(panel);
  const footer=hero.querySelector(".prism-hero-footer");
  if(footer)footer.innerHTML='<span>GREG / FORM LAB</span><span>SCROLL TO EXPLORE ↓</span>';
})();
