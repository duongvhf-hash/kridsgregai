/* Workspace navigation, conversations and preferences. The stream renderer lives in script.js. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const scriptBase = new URL(".", document.currentScript.src);
  const base = scriptBase.pathname;
  const routes = ["home", "explore", "explore/llm", "explore/image", "explore/video", "updates", "chat"];
  const root = $("workspace");
  const mobile = matchMedia("(max-width: 760px)");
  const systemTheme = matchMedia("(prefers-color-scheme: light)");
  const defaults = { theme:"light", themeVersion:2, performance:"auto", font:"normal", motion:"full", sounds:false, music:false };
  const prefsKey = "greg_workspace_preferences_v1";
  let prefs = {...defaults};
  try {
    const saved = JSON.parse(localStorage.getItem(prefsKey) || "{}");
    prefs = {...defaults, ...saved};
    if (saved.themeVersion !== 2 && saved.theme === "dark") prefs.theme = "light";
  } catch {}
  // Earlier versions saved dark as the default for everyone. Migrate once.
  if (prefs.themeVersion !== 2) { if (prefs.theme === "dark") prefs.theme = "light"; prefs.themeVersion = 2; }
  window.gregPrefs = prefs;
  window.gregRun = null;
  let listInitialized = false;
  let chats = [], current = null, draft = {id:null, title:"New conversation", messages:[]};
  let route = "home", db = null, fallback = false, renameId = null, toastTimer, routeEnteredAt = performance.now();
  const drafts = new Map(), fragments = new Map();
  const id = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const h = [...bytes].map(n => n.toString(16).padStart(2,"0")).join("");
    return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-");
  };
  const currentChat = () => chats.find(c => c.id === current) || draft;
  const key = () => current || "__draft";
  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("visible"), 2800);
  }
  function openDatabase() {
    return new Promise(resolve => {
      if (!("indexedDB" in window)) { fallback = true; resolve(); return; }
      const req = indexedDB.open("greg-workspace", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("workspace");
      req.onsuccess = () => { db = req.result; resolve(); };
      req.onerror = req.onblocked = () => { fallback = true; resolve(); };
    });
  }
  function readStore() {
    if (fallback) {
      try { return Promise.resolve(JSON.parse(localStorage.getItem("greg_workspace_v1") || "null")); }
      catch { return Promise.resolve(null); }
    }
    return new Promise(resolve => {
      const req = db.transaction("workspace").objectStore("workspace").get("data");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }
  function persist() {
    const data = {chats, current, params:state.params, preset:state.preset};
    try {
      if (fallback) { localStorage.setItem("greg_workspace_v1", JSON.stringify(data)); return; }
      if (!db) return;
      const tx = db.transaction("workspace", "readwrite");
      tx.objectStore("workspace").put(data, "data");
      tx.onerror = () => toast("Could not save chats on this device.");
    } catch { toast("Could not save chats on this device."); }
  }
  function applyPrefs() {
    const theme = prefs.theme === "system" ? (systemTheme.matches ? "light" : "dark") : prefs.theme;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f7f7f1" : "#191d1a");
    document.documentElement.dataset.motion = prefs.motion;
    const lowDevice = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 4);
    document.documentElement.dataset.performance = prefs.performance === "low" ||
      (prefs.performance !== "full" && lowDevice) ? "low" : "full";
    document.documentElement.style.setProperty("--text-scale", ({small:"14px",normal:"16px",large:"18px",xl:"21px"})[prefs.font] || "16px");
    window.gregPrefs = prefs;
    window.dispatchEvent(new Event("greg:motion"));
    try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch {}
    $("themeSetting").value = prefs.theme;
    $("fontSetting").value = prefs.font;
    $("motionSetting").value = prefs.motion;
    $("performanceSetting").value = prefs.performance || "auto";
    $("soundSetting").checked = prefs.sounds;
    $("musicSetting").checked = prefs.music;
    if (prefs.music) bgMusic.play().catch(() => {});
    else bgMusic.pause();
  }
  function routeFromLocation() {
    const path = location.protocol === "file:" ? location.hash.slice(1) :
      location.pathname.startsWith(base) ? location.pathname.slice(base.length) : "";
    return routes.includes(path.replace(/^\/+|\/+$/g, "")) ? path.replace(/^\/+|\/+$/g, "") : "home";
  }
  function routeUrl(name) {
    if (location.protocol !== "file:") return base + name;
    const url = new URL(location.href); url.hash = name; return url.href;
  }
  const discovery = $("discoveryScroll");
  const sections = {home:$("homeScreen"), explore:$("exploreScreen"), updates:$("updatesScreen")};
  let scrollLock = false, lockTimer = 0, scrollFrame = 0;
  const sectionRoute = name => Object.hasOwn(sections, name);
  const sectionTop = name => sections[name].getBoundingClientRect().top - discovery.getBoundingClientRect().top + discovery.scrollTop;
  function paintRoute(name) {
    const titles = {"explore/llm":"Greg LLM","explore/image":"Image Generator","explore/video":"Video Generator"};
    $("pageTitle").textContent = titles[name] || name[0].toUpperCase() + name.slice(1);
    const active = name.startsWith("explore/") ? "explore" : name;
    document.querySelectorAll(".side-nav [data-route]").forEach(a => {
      a.classList.toggle("active", a.dataset.route === active);
      if (a.dataset.route === active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  function unlockScroll() { scrollLock = false; }
  function holdScroll() { scrollLock = true; clearTimeout(lockTimer); lockTimer = setTimeout(unlockScroll, 180); }
  function showRoute(name, push = true) {
    if (!routes.includes(name)) name = "home";
    const previous = route, wasDiscovery = sectionRoute(previous);
    route = name;
    if (previous !== name) routeEnteredAt = performance.now();
    const target = routeUrl(name);
    if (push && (location.protocol === "file:" ? location.href !== target : location.pathname !== target)) history.pushState(null, "", target);
    const section = sectionRoute(name), chat = name === "chat";
    discovery.dataset.mode = section ? "sections" : chat ? "hidden" : "detail";
    $("chatScreen").style.display = chat ? "flex" : "none";
    for (const [key, view] of Object.entries(sections)) view.style.display = section || key === "explore" && !chat ? "flex" : "none";
    document.querySelectorAll("[data-explore-page]").forEach(page => { page.hidden = page.dataset.explorePage !== (section ? "explore" : name); });
    document.querySelectorAll(".video-example video").forEach(video => { if (name !== "explore/video") video.pause(); });
    paintRoute(name);
    root.classList.remove("mobile-open");
    if (section) {
      holdScroll();
      const smooth = wasDiscovery && push && !matchMedia("(prefers-reduced-motion: reduce)").matches && prefs.motion !== "off";
      discovery.scrollTo({top:sectionTop(name), behavior:smooth ? "smooth" : "instant"});
    } else if (!chat) {
      holdScroll(); discovery.scrollTo({top:0, behavior:"instant"});
    }
    if (chat) { decorate(); requestAnimationFrame(() => scrollBottom(false)); }
  }
  function syncSection() {
    scrollFrame = 0;
    if (discovery.dataset.mode !== "sections") return;
    if (scrollLock) { holdScroll(); return; }
    const marker = discovery.scrollTop + Math.min(discovery.clientHeight * .32, 220);
    const name = ["updates", "explore", "home"].find(key => sectionTop(key) <= marker) || "home";
    if (name === route) return;
    route = name; paintRoute(name);
    history.replaceState(null, "", routeUrl(name));
  }
  discovery.addEventListener("scroll", () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(syncSection);
  }, {passive:true});
  ["wheel", "touchstart", "pointerdown"].forEach(type => discovery.addEventListener(type, unlockScroll, {passive:true}));
  function stashDraft() {
    drafts.set(key(), {text:el.input.value, images:pendingImages, files:pendingFiles});
  }
  function restoreDraft() {
    const d = drafts.get(key()) || {text:"", images:[], files:[]};
    el.input.value = d.text;
    pendingImages = d.images; pendingFiles = d.files;
    resizeInput(); renderImagePreviews(); renderFilePreviews();
  }
  function renderList() {
    const list = $("chatList");
    const knownIds = new Set([...list.querySelectorAll("[data-chat-id]")].map(row => row.dataset.chatId));
    list.replaceChildren();
    if (!chats.length) {
      const empty = document.createElement("div");
      empty.className = "empty-history"; empty.textContent = "Your conversations will appear here.";
      list.append(empty);
    }
    chats.forEach(chat => {
      const row = document.createElement("div");
      row.className = "chat-entry" + (chat.id === current ? " active" : "") + (listInitialized && !knownIds.has(chat.id) ? " arriving" : "");
      row.dataset.chatId = chat.id;
      const open = document.createElement("button");
      open.textContent = chat.title;
      open.onclick = () => { switchChat(chat.id); showRoute("chat"); };
      const menu = document.createElement("button");
      menu.className = "entry-menu"; menu.textContent = "···";
      menu.setAttribute("aria-label", "Options for " + chat.title);
      menu.onclick = e => { e.stopPropagation(); chatMenu(chat, menu); };
      row.append(open, menu); list.append(row);
    });
    listInitialized = true;
    $("chatTitle").textContent = currentChat().title;
    refreshControls();
  }
  function closeMenu() { document.querySelector(".context-menu")?.remove(); }
  function chatMenu(chat, button) {
    closeMenu();
    const menu = document.createElement("div"); menu.className = "context-menu";
    const rect = button.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(rect.left, innerWidth - 170)) + "px";
    menu.style.top = Math.min(rect.bottom + 4, innerHeight - 90) + "px";
    const rename = document.createElement("button"); rename.textContent = "Rename";
    rename.onclick = () => {
      closeMenu(); renameId = chat.id; $("renameInput").value = chat.title; $("renameDialog").showModal();
    };
    const remove = document.createElement("button"); remove.textContent = "Delete";
    remove.disabled = window.gregRun?.chatId === chat.id;
    remove.onclick = () => {
      closeMenu();
      if (!confirm("Delete this conversation?")) return;
      const index = chats.indexOf(chat); if (index < 0) return;
      if (current === chat.id) switchChat(null);
      chats.splice(index, 1); drafts.delete(chat.id); fragments.delete(chat.id);
      persist(); renderList(); toast("Conversation deleted");
    };
    menu.append(rename, remove); document.body.append(menu);
  }
  function renderCurrent() {
    state.conversation = currentChat().messages;
    el.messages.replaceChildren();
    const frag = fragments.get(current);
    if (frag && window.gregRun?.chatId === current) {
      el.messages.append(frag); fragments.delete(current);
    } else {
      el.messages.classList.add("replaying");
      replayConversation();
      requestAnimationFrame(() => requestAnimationFrame(() => el.messages.classList.remove("replaying")));
    }
    decorate(); renderList();
  }
  function switchChat(next) {
    if (next === current) return;
    stashDraft();
    if (window.gregRun && window.gregRun.chatId === current) {
      const frag = document.createDocumentFragment();
      while (el.messages.firstChild) frag.append(el.messages.firstChild);
      fragments.set(current, frag);
    }
    current = next;
    renderCurrent(); restoreDraft();
  }
  function decorate() {
    const rows = [...el.messages.querySelectorAll(".message-row.user")];
    const indices = currentChat().messages.map((m,i) => m.role === "user" ? i : -1).filter(i => i >= 0);
    rows.forEach((row, n) => {
      if (row.querySelector(".message-edit") || indices[n] === undefined) return;
      const button = document.createElement("button");
      button.className = "message-edit"; button.textContent = "Edit";
      button.onclick = () => editMessage(row, indices[n]);
      row.querySelector(".message-content")?.append(button);
    });
  }
  function editMessage(row, index) {
    if (window.gregRun) { toast("Stop the current response before editing."); return; }
    const chat = currentChat(), message = chat.messages[index];
    if (!message || row.querySelector(".edit-box")) return;
    const content = row.querySelector(".message-content");
    const box = document.createElement("textarea"); box.className = "edit-box"; box.value = message.content || "";
    const actions = document.createElement("div");
    const cancel = document.createElement("button"); cancel.className = "text-control"; cancel.textContent = "Cancel";
    cancel.onclick = () => { box.remove(); actions.remove(); };
    const save = document.createElement("button"); save.className = "text-control"; save.textContent = "Save & regenerate";
    save.onclick = () => {
      if (!box.value.trim() && !message.images?.length && !message.files?.length) return;
      if (index < chat.messages.length - 1 && !confirm("Regenerate from this message? Later messages will be removed.")) return;
      const text = box.value.trim();
      chat.messages.splice(index);
      pendingImages = message.images || []; pendingFiles = message.files || [];
      el.input.value = text;
      renderCurrent(); renderImagePreviews(); renderFilePreviews(); persist();
      send();
    };
    actions.append(cancel, save); content.append(box, actions); box.focus();
  }
  function refreshControls() {
    const run = window.gregRun, button = el.sendBtn;
    const stopping = !!run && run.chatId === current;
    button.classList.toggle("stopping", stopping);
    button.disabled = !!run && !stopping;
    button.innerHTML = stopping ? "<span>■</span><span>Stop</span>" :
      '<svg><use href="#i-arrow"/></svg><span>' + (run ? "Busy" : "Send") + "</span>";
    button.setAttribute("aria-label", stopping ? "Stop generation" : "Send message");
  }
  async function stop() {
    const run = window.gregRun;
    if (!run || run.stopping) return;
    run.stopping = true; el.memoryHint.textContent = "Stopping…";
    // The ID is created before fetch, so retry briefly if registration is still pending.
    try {
      let stopped = false;
      for (let i=0; i<4 && !stopped && window.gregRun === run; i++) {
        const response = await fetch(GREG_API_BASE + "/chat/stop", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({generation_id:run.id})
        });
        if (!response.ok) throw Error("Stop failed");
        stopped = (await response.json()).stopped;
        if (!stopped) await sleep(250);
      }
      if (!stopped && window.gregRun === run) run.controller.abort();
    } catch {
      run.controller.abort();
      toast("Connection interrupted. Stopping the stream.");
    }
  }
  async function send() {
    if (window.gregRun || isSending) return;
    const text = el.input.value.trim();
    if (!text && !pendingImages.length && !pendingFiles.length) return;
    if (!current) {
      const oldKey = key();
      const chat = {id:id(), title:(text || "Attachment").slice(0, 48), messages:draft.messages};
      chats.unshift(chat); current = chat.id; draft = {id:null,title:"New conversation",messages:[]};
      drafts.delete(oldKey); state.conversation = chat.messages;
    }
    const chat = currentChat();
    const images = cloneImagesForStorage(pendingImages), files = cloneFilesForStorage(pendingFiles);
    el.input.value = ""; pendingImages = []; pendingFiles = [];
    resizeInput(); renderImagePreviews(); renderFilePreviews();
    addUserMessage(text, images, files);
    const run = {id:id(), chatId:chat.id, controller:new AbortController(), stopping:false};
    window.gregRun = run; isSending = true;
    // streamMessage snapshots the previous history before the new turn is stored.
    const work = streamMessage(text, images, files);
    const user = {role:"user", content:text, images, files, imageDescription:null};
    chat.messages.push(user); decorate(); persist(); renderList(); updateUI(); refreshControls();
    try {
      const result = await work;
      user.imageDescription = result.imageDescription || null;
      if (result.answer || result.generatedFiles?.length || result.imageResult) {
        chat.messages.push({role:"assistant",content:result.answer || "",images:[],files:[],
          generatedFiles:result.generatedFiles || [],generatedImage:result.imageResult || null});
      }
      if (run.stopping) toast("Response stopped");
      connected = true;
    } catch (error) {
      if (!run.stopping) {
        console.error(error); toast("Could not complete the response.");
        if (current === chat.id) addStaticGregMessage("Could not connect to Greg. Please try again.");
        connected = false;
      }
    } finally {
      window.gregRun = null; isSending = false; fragments.delete(chat.id);
      persist(); renderList(); updateUI(); refreshControls();
      if (current === chat.id) { renderCurrent(); el.input.focus(); }
    }
  }
  function clear() {
    if (window.gregRun?.chatId === current) { toast("Stop the response first."); return; }
    if (!currentChat().messages.length || !confirm("Clear this conversation?")) return;
    currentChat().messages.splice(0); persist(); renderCurrent();
  }
  window.gregWorkspace = {send, stop, persist, refreshControls, clear, currentId:() => current};
  document.addEventListener("click", e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest("[data-route]");
    if (link) {
      e.preventDefault(); e.stopImmediatePropagation(); showRoute(link.dataset.route);
      if (link.dataset.prompt) { el.input.value = link.dataset.prompt; resizeInput(); el.input.focus(); }
    }
    if (!e.target.closest(".context-menu,.entry-menu")) closeMenu();
  }, true);
  el.sendBtn.addEventListener("click", e => {
    if (window.gregRun) { e.stopImmediatePropagation(); if (window.gregRun.chatId === current) stop(); }
  }, true);
  $("newChat").onclick = () => {
    if (current === null) { showRoute("chat"); el.input.focus(); return; }
    switchChat(null); showRoute("chat"); el.input.focus();
  };
  $("toggleSidebar").onclick = () => {
    if (mobile.matches) root.classList.toggle("mobile-open");
    else root.classList.toggle("sidebar-collapsed");
    $("toggleSidebar").setAttribute("aria-expanded", String(mobile.matches ? root.classList.contains("mobile-open") : !root.classList.contains("sidebar-collapsed")));
  };
  $("sidebarScrim").onclick = () => root.classList.remove("mobile-open");
  $("openSettings").onclick = () => { root.classList.remove("mobile-open"); $("settingsDialog").showModal(); };
  [["themeSetting","theme"],["fontSetting","font"],["motionSetting","motion"],["performanceSetting","performance"]].forEach(([element,prop]) => {
    $(element).onchange = e => { prefs[prop] = e.target.value; applyPrefs(); };
  });
  [["soundSetting","sounds"],["musicSetting","music"]].forEach(([element,prop]) => {
    $(element).onchange = e => { prefs[prop] = e.target.checked; applyPrefs(); };
  });
  $("resetSettings").onclick = () => { prefs = {...defaults}; applyPrefs(); toast("Settings reset"); };
  systemTheme.addEventListener("change", applyPrefs);
  $("cancelRename").onclick = () => $("renameDialog").close();
  $("renameForm").onsubmit = e => {
    e.preventDefault(); const chat = chats.find(c => c.id === renameId);
    const title = $("renameInput").value.trim();
    if (chat && title) { chat.title = title; persist(); renderList(); }
    $("renameDialog").close();
  };
  window.addEventListener("popstate", () => showRoute(routeFromLocation(), false));
  document.addEventListener("keydown", e => { if (e.key === "Escape") { closeMenu(); root.classList.remove("mobile-open"); } });
  function setupShowcase() {
    const home = $("homeScreen"), hero = home.querySelector(".prism-hero");
    const art = hero.querySelector(".prism-art");
    const progress = home.querySelector(".showcase-progress span");
    const tabs = [...home.querySelectorAll("[data-cap]")];
    function selectTab(tab, focus = false) {
      tabs.forEach(item => {
        const selected = item === tab;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
        $("panel-" + item.dataset.cap).hidden = !selected;
      });
      if (focus) tab.focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => selectTab(tab));
      tab.addEventListener("keydown", event => {
        let next;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        else return;
        event.preventDefault(); selectTab(tabs[next], true);
      });
    });
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => entry.target.classList.toggle("in-view", entry.isIntersecting));
      }, {root:home, threshold:0.06});
      home.querySelectorAll(".studio-reveal").forEach(section => observer.observe(section));
      home.classList.add("studio-ready");
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canAnimate = () => !reduced.matches && prefs.motion !== "off" && document.documentElement.dataset.performance !== "low";
    let frame = 0;
    function updateProgress() {
      frame = 0;
      const range = Math.max(1, home.offsetHeight - discovery.clientHeight);
      progress.style.transform = "scaleX(" + Math.max(0, Math.min(1, discovery.scrollTop / range)) + ")";
    }
    discovery.addEventListener("scroll", () => { if (!frame) frame = requestAnimationFrame(updateProgress); }, {passive:true});
    hero.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || !canAnimate()) return;
      const r = hero.getBoundingClientRect();
      art.style.setProperty("--studio-x", ((event.clientX - r.left) / r.width * 2 - 1) * 9 + "px");
      art.style.setProperty("--studio-y", ((event.clientY - r.top) / r.height * 2 - 1) * 9 + "px");
    }, {passive:true});
    hero.addEventListener("pointerleave", () => {
      art.style.setProperty("--studio-x", "0px"); art.style.setProperty("--studio-y", "0px");
    });
    window.addEventListener("resize", updateProgress);
    window.addEventListener("greg:home", updateProgress);
    updateProgress();
  }
  if (location.protocol === "file:") {
    document.querySelectorAll("[data-route]").forEach(link => { link.href = routeUrl(link.dataset.route); });
    window.addEventListener("hashchange", () => showRoute(routeFromLocation(), false));
  }
  setupShowcase();
  document.querySelectorAll("[data-release-filter]").forEach(button => {
    button.addEventListener("click", () => {
      const filter = button.dataset.releaseFilter;
      document.querySelectorAll("[data-release-filter]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      document.querySelectorAll("[data-release]").forEach(card => { card.hidden = filter !== "all" && card.dataset.release !== filter; });
    });
  });
  applyPrefs();
  (async () => {
    await openDatabase();
    const stored = await readStore();
    if (stored && Array.isArray(stored.chats)) {
      chats = stored.chats.filter(c => c && typeof c.id === "string" && Array.isArray(c.messages));
      current = chats.some(c => c.id === stored.current) ? stored.current : null;
      if (stored.params) state.params = stored.params;
      if (stored.preset && PRESET_PARAMS[stored.preset]) {
        state.preset = activePreset = stored.preset; updatePresetUI();
      }
    } else if (state.conversation.length) {
      const chat = {id:id(), title:(state.conversation.find(m => m.role === "user")?.content || "Imported chat").slice(0,48), messages:state.conversation};
      chats = [chat]; current = chat.id; persist();
    }
    renderCurrent(); restoreDraft();
    const initial = routeFromLocation();
    if (location.protocol !== "file:" && (location.pathname === base || location.pathname === base + "index.html"))
      history.replaceState(null, "", routeUrl(initial) + location.search + location.hash);
    else if (location.protocol === "file:" && !location.hash) history.replaceState(null, "", routeUrl("home"));
    showRoute(initial, false);
  })().catch(error => { console.error(error); toast("Could not load saved conversations."); showRoute(routeFromLocation(), false); });
})();
