(() => {
  const home = document.getElementById("homeScreen");
  const explore = document.getElementById("exploreScreen");
  const updates = document.getElementById("updatesScreen");
  if (!home || !explore || !updates) return;
  [home, explore, updates].forEach(view => view.classList.add("experience"));
  const hero = home.querySelector(".prism-hero");
  if (hero) {
    hero.classList.add("experience-hero");
    hero.querySelector("h1").innerHTML = 'A space to<br><em>think bigger.</em>';
    hero.querySelector(".prism-copy p").textContent = "Your ideas, conversations and creative tools come together in Greg’s workspace.";
    hero.querySelector(".prism-eyebrow").innerHTML = '<span class="prism-dot"></span> GREG AI <i></i> CREATIVE WORKSPACE';
    hero.querySelector(".prism-float-label").innerHTML = '<span>✦</span> FORM STUDY <b>01 / 03</b>';
  }
  const scenes = [
    {name:"Think", label:"Reasoning", title:"Find the thread.", text:"Explore a question from different angles, break down a difficult topic, and keep the conversation moving.", prompt:"Explain how a neural network learns, step by step.", visual:"think"},
    {name:"Build", label:"Code", title:"Turn ideas into code.", text:"Work through an implementation, review a snippet, or understand how a program fits together.", prompt:"Help me review a Python function.", visual:"build"},
    {name:"Create", label:"Documents", title:"Make something useful.", text:"Draft a report, outline a presentation, or organize a spreadsheet into a downloadable file.", prompt:"Help me plan a presentation about my topic.", visual:"create"}
  ];
  const art = {
    think: '<div class="scene-orb"><i></i><i></i><i></i><b>✦</b></div><div class="scene-note">QUESTION <strong>How does learning work?</strong></div>',
    build: '<div class="scene-code"><small>● &nbsp; ● &nbsp; ● &nbsp; / workspace.py</small><code><span>def</span> connect(ideas):<br>&nbsp;&nbsp; <span>return</span> ideas</code></div><div class="scene-note">CODE REVIEW <strong>Ready to explore</strong></div>',
    create: '<div class="scene-paper paper-back"></div><div class="scene-paper"><small>GREG / DOCUMENT</small><b>Project brief</b><i></i><i></i><i></i><i></i></div><div class="scene-note">FILE STUDIO <strong>Word · Slides · Sheets</strong></div>'
  };
  const story = document.createElement("section");
  story.className = "experience-story";
  story.innerHTML = '<div class="story-heading"><div class="exp-kicker"><b>01</b> / WORKSPACE TOUR</div><h2>From thought to finished work.</h2><p>Explore three ways to work with Greg.</p></div><div class="story-stage"><div class="story-controls" role="tablist" aria-label="Workspace tour"></div><div class="story-display" role="tabpanel"><div class="scene-art" aria-hidden="true"></div><div class="scene-copy"><div class="exp-kicker scene-label"></div><h3></h3><p></p><a class="scene-action" href="chat" data-route="chat">Try in chat ↗</a></div></div></div>';
  home.querySelector(".studio-capabilities").before(story);
  const controls = story.querySelector(".story-controls");
  const display = story.querySelector(".story-display");
  let selected = 0;
  scenes.forEach((scene, index) => {
    const button = document.createElement("button");
    button.type = "button"; button.role = "tab";
    button.innerHTML = '<span>0' + (index + 1) + '</span><strong>' + scene.name + '</strong><b>↗</b>';
    controls.append(button);
    button.addEventListener("click", () => select(index));
    button.addEventListener("keydown", event => {
      if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? scenes.length - 1 :
        (selected + (event.key === "ArrowRight" ? 1 : -1) + scenes.length) % scenes.length;
      select(next); controls.children[next].focus();
    });
  });
  function select(index) {
    selected = index;
    const scene = scenes[index];
    [...controls.children].forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === index)); button.tabIndex = i === index ? 0 : -1;
    });
    display.dataset.scene = scene.visual;
    display.querySelector(".scene-art").innerHTML = art[scene.visual];
    display.querySelector(".scene-label").textContent = "0" + (index + 1) + " / " + scene.label;
    display.querySelector("h3").textContent = scene.title;
    display.querySelector("p").textContent = scene.text;
    display.querySelector("a").dataset.prompt = scene.prompt;
    display.classList.remove("scene-change");
    requestAnimationFrame(() => display.classList.add("scene-change"));
  }
  select(0);
  const oldCapabilities = home.querySelector(".studio-capabilities");
  if (oldCapabilities) {
    const files = document.createElement("section");
    files.className = "exp-files";
    files.innerHTML = '<div class="story-heading"><div class="exp-kicker"><b>02</b> / FILE STUDIO</div><h2>Take your work further.</h2><p>Ask Greg to create a downloadable file in your preferred format.</p></div><div class="exp-file-grid"></div>';
    const formats = [
      ["Word", "DOCX", "Draft a structured document", "word", "Create a Word document about "],
      ["PowerPoint", "PPTX", "Plan a visual presentation", "slides", "Create a PowerPoint presentation about "],
      ["Excel", "XLSX", "Organize data and formulas", "sheet", "Create an Excel workbook for "]
    ];
    formats.forEach(([name, extension, description, kind, prompt]) => {
      const card = document.createElement("a");
      card.className = "exp-file-card file-" + kind;
      card.href = "chat"; card.dataset.route = "chat"; card.dataset.prompt = prompt;
      card.innerHTML = '<div class="file-illustration" aria-hidden="true"><div class="file-layer"></div><div class="file-face"><b>' + extension + '</b><i></i><i></i><i></i></div></div><div class="file-card-copy"><span>' + extension + ' / FORMAT</span><h3>' + name + ' <b>↗</b></h3><p>' + description + '</p></div>';
      files.querySelector(".exp-file-grid").append(card);
    });
    oldCapabilities.replaceWith(files);
  }

  const library = explore.querySelector(".studio-library");
  if (library) {
    const heading = library.querySelector(".library-heading");
    heading.insertAdjacentHTML("afterend", '<div class="exp-model-nav" role="group" aria-label="Model spotlight"><button type="button" data-model="llm" aria-pressed="true">Language</button><button type="button" data-model="image" aria-pressed="false">Image</button><button type="button" data-model="video" aria-pressed="false">Video</button></div><div class="exp-spotlight"><div class="spot-copy"><div class="exp-kicker spot-status"></div><h2></h2><p></p><a class="spot-link" data-route="explore/llm" href="explore/llm">Open model ↗</a></div><div class="spot-art" aria-hidden="true"></div></div>');
    const models = {
      llm: {title:"Greg LLM", status:"AVAILABLE IN CHAT", text:"A conversational model for questions, writing, code and documents.", art:art.build, route:"explore/llm"},
      image: {title:"Image Generator", status:"NOT RELEASED", text:"Browse the example gallery and the prompts behind each image.", art:'<img src="media/example-2.jpg" alt="">', route:"explore/image"},
      video: {title:"Video Generator", status:"COMING SOON", text:"Explore a sample scene and its prompt in the video preview.", art:'<div class="spot-video">▶<small>MOTION STUDY / 03</small></div>', route:"explore/video"}
    };
    const spot = library.querySelector(".exp-spotlight");
    const buttons = [...library.querySelectorAll("[data-model]")];
    function showModel(key) {
      const model = models[key];
      buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.model === key)));
      spot.dataset.model = key;
      spot.querySelector(".spot-status").textContent = model.status;
      spot.querySelector("h2").textContent = model.title;
      spot.querySelector("p").textContent = model.text;
      const link = spot.querySelector("a");
      link.dataset.route = model.route;
      const base = document.querySelector("base")?.href || location.href;
      link.href = location.protocol === "file:" ? "#/" + model.route : new URL(model.route, base).href;
      spot.querySelector(".spot-art").innerHTML = model.art;
      spot.classList.remove("scene-change");
      requestAnimationFrame(() => spot.classList.add("scene-change"));
    }
    buttons.forEach(b => b.addEventListener("click", () => showModel(b.dataset.model)));
    showModel("llm");
  }

  const page = updates.querySelector(".release-page");
  if (page) {
    const cards = [...page.querySelectorAll(".release-card")];
    const details = {
      workspace:["Home includes interactive previews for reasoning, code and documents.","Explore lets you switch between language, image and video previews."],
      chat:["Use the conversation menu to rename or remove a chat.","Edit a message to revisit the conversation, or stop a response while it streams."],
      models:["Greg LLM opens in Chat.","Image and video pages show examples and release status."]
    };
    const search = document.createElement("label");
    search.className = "release-search";
    search.innerHTML = '<span>Search release notes</span><input type="search" placeholder="Search updates…">';
    page.querySelector(".release-filter").before(search);
    cards.forEach(card => {
      const detailsEl = document.createElement("details");
      const list = details[card.dataset.release] || [];
      detailsEl.innerHTML = '<summary>See details</summary><ul>' + list.map(x => '<li>' + x + '</li>').join("") + '</ul>';
      card.append(detailsEl);
    });
    const empty = document.createElement("p");
    empty.className = "release-empty"; empty.hidden = true; empty.textContent = "No updates match your search.";
    page.querySelector(".release-timeline").after(empty);
    function filterNotes() {
      const active = page.querySelector('[data-release-filter][aria-pressed="true"]')?.dataset.releaseFilter || "all";
      const query = search.querySelector("input").value.trim().toLowerCase();
      cards.forEach(card => { card.hidden = (active !== "all" && card.dataset.release !== active) || !card.textContent.toLowerCase().includes(query); });
      empty.hidden = cards.some(card => !card.hidden);
    }
    search.querySelector("input").addEventListener("input", filterNotes);
    page.querySelectorAll("[data-release-filter]").forEach(b => b.addEventListener("click", filterNotes));
  }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if ("IntersectionObserver" in window && !reduce.matches) {
    [home, explore, updates].forEach(view => {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("exp-seen");
          observer.unobserve(entry.target);
        }
      }), {root:view, threshold:.08});
      view.querySelectorAll(".experience-story,.exp-spotlight,.release-card,.library-grid").forEach(el => {
        el.classList.add("exp-observe"); observer.observe(el);
      });
    });
  }
  let scrollFrame = 0;
  home.addEventListener("scroll", () => {
    if (scrollFrame || reduce.matches || document.documentElement.dataset.motion === "off" ||
        document.documentElement.dataset.performance === "low") return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      hero?.style.setProperty("--exp-drift", Math.min(home.scrollTop * .12, 38) + "px");
    });
  }, {passive:true});
})();
