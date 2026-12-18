const header = document.querySelector(".site-header");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const readingsCard = document.querySelector(".readings");
if (readingsCard && !reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  readingsCard.addEventListener("pointermove", (event) => {
    const bounds = readingsCard.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    readingsCard.style.setProperty("--tilt-x", `${(0.5 - y) * 6}deg`);
    readingsCard.style.setProperty("--tilt-y", `${(x - 0.5) * 8}deg`);
    readingsCard.style.setProperty("--pointer-x", `${x * 100}%`);
    readingsCard.style.setProperty("--pointer-y", `${y * 100}%`);
  }, { passive: true });
  readingsCard.addEventListener("pointerleave", () => {
    readingsCard.style.removeProperty("--tilt-x");
    readingsCard.style.removeProperty("--tilt-y");
  });
}

// The bar hides while you read down and returns when you scroll up.
let lastY = window.scrollY;
let ticking = false;
window.addEventListener("scroll", () => {
  if (!header || ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = window.scrollY;
    header.toggleAttribute("data-scrolled", y > 24);
    const goingDown = y > lastY + 4;
    const goingUp = y < lastY - 4;
    if (goingDown && y > 400 && !header.contains(document.activeElement)) header.setAttribute("data-hidden", "");
    if (goingUp || y < 400) header.removeAttribute("data-hidden");
    lastY = y;
    ticking = false;
  });
}, { passive: true });
header?.addEventListener("focusin", () => header.removeAttribute("data-hidden"));

// Scroll-linked: the progress line.
const root = document.documentElement;
const progress = document.querySelector(".progress");
let scrollQueued = false;
const syncScroll = () => {
  scrollQueued = false;
  const y = window.scrollY;
  const max = Math.max(1, root.scrollHeight - window.innerHeight);
  progress?.style.setProperty("--p", Math.min(1, y / max).toFixed(4));
};
window.addEventListener("scroll", () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(syncScroll);
}, { passive: true });
window.addEventListener("resize", syncScroll);
syncScroll();

// The side rail marks the section in view.
const railLinks = [...document.querySelectorAll(".rail a")];
const railSections = railLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
if (railSections.length) {
  const railSpy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      railLinks.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === `#${entry.target.id}`)));
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  railSections.forEach((s) => railSpy.observe(s));
  railLinks.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#top")));
}

// Blocks settle in as they scroll into view. Content stays visible if this cannot run.
const revealables = [...document.querySelectorAll("[data-reveal], [data-reveal-group]")];
if (revealables.length) {
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealables.forEach((el) => el.classList.add("is-in"));
  } else {
    document.querySelectorAll("[data-reveal-group]").forEach((group) => {
      [...group.children].forEach((child, i) => child.style.setProperty("--i", i));
    });
    const reveal = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        reveal.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.05 });
    revealables.forEach((el) => reveal.observe(el));
  }
}

// The nav marks the section in view.
const navLinks = [...document.querySelectorAll(".nav-links a")];
const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
if (sections.length) {
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#${entry.target.id}`));
      navLinks.forEach((a) => { if (a.hasAttribute("aria-current")) a.setAttribute("aria-current", "true"); });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => spy.observe(s));
  const hero = document.querySelector(".hero");
  if (hero) new IntersectionObserver(([e]) => { if (e.isIntersecting) navLinks.forEach((a) => a.removeAttribute("aria-current")); }, { rootMargin: "0px 0px -60% 0px" }).observe(hero);
}

// A result row opens the role it came from, flashes its edge, or steps the pipeline to the matching stage.
const flash = (el) => {
  if (!el || reduceMotion) return;
  el.classList.remove("is-flash");
  void el.offsetWidth;
  el.classList.add("is-flash");
  setTimeout(() => el.classList.remove("is-flash"), 1300);
};
let pipelineApi = null;
document.querySelectorAll(".reading-row, .tl__bar").forEach((row) => {
  row.addEventListener("click", (e) => {
    if (row.dataset.stage !== undefined && pipelineApi) {
      e.preventDefault();
      pipelineApi.goTo(Number(row.dataset.stage));
      return;
    }
    const details = document.getElementById(row.dataset.open || "");
    if (details && details.tagName === "DETAILS") {
      details.open = true;
      setTimeout(() => flash(details.closest(".trail__entry")), reduceMotion ? 0 : 550);
    }
  });
});

// A role closes with a short fade instead of snapping shut.
document.querySelectorAll(".trail summary").forEach((summary) => {
  summary.addEventListener("click", (e) => {
    const details = summary.parentElement;
    if (!details.open || reduceMotion) return;
    e.preventDefault();
    const close = () => { details.open = false; };
    details.querySelector(".trail__body").animate(
      [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }],
      { duration: 160, easing: "cubic-bezier(0.7, 0, 0.84, 0)" }
    ).finished.then(close, close);
  });
});

// Tabs: the RAG pipeline stages and the project switcher.
document.querySelectorAll('[role="tablist"]').forEach((list) => {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  const pipeline = list.closest(".pipeline");
  const wrap = panels[0]?.parentElement;
  let current = Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));
  let pinned = false;
  let lockUntil = 0;
  let scrollToStage = () => {};

  const select = (index, focus, fromScroll) => {
    wrap?.style.setProperty("--dir", index >= current ? 1 : -1);
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      if (panels[i]) panels[i].hidden = !on;
    });
    if (pipeline) pipeline.style.setProperty("--stage", index);
    current = index;
    if (focus) tabs[index].focus();
    if (pipeline && pinned && !fromScroll) scrollToStage(index, false);
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(i, false));
    tab.addEventListener("keydown", (e) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (e.key in keys) { e.preventDefault(); select((i + keys[e.key] + tabs.length) % tabs.length, true); }
      if (e.key === "Home") { e.preventDefault(); select(0, true); }
      if (e.key === "End") { e.preventDefault(); select(tabs.length - 1, true); }
    });
  });

  select(current, false, true);

  // The pipeline section stays pinned while the page scrolls, and scrolling steps through its stages.
  if (pipeline) {
    const section = pipeline.closest(".case");
    const holder = pipeline.closest(".container");
    const runway = section.querySelector(".case__runway");
    const mq = window.matchMedia("(min-width: 60rem) and (min-height: 560px) and (prefers-reduced-motion: no-preference)");
    const stickyTop = () => parseFloat(getComputedStyle(holder).top) || 0;
    const applyMode = () => { pinned = mq.matches; section.classList.toggle("is-pinned", pinned); };
    mq.addEventListener("change", applyMode);
    applyMode();

    scrollToStage = (index, smooth) => {
      const r = runway.getBoundingClientRect();
      const p = (index + 0.5) / tabs.length;
      const y = window.scrollY + r.top - stickyTop() - holder.offsetHeight + p * r.height;
      if (smooth) lockUntil = performance.now() + 1500;
      window.scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "instant" });
    };

    let queued = false;
    const onScroll = () => {
      queued = false;
      if (!pinned || performance.now() < lockUntil) return;
      const r = runway.getBoundingClientRect();
      const p = (stickyTop() + holder.offsetHeight - r.top) / Math.max(1, r.height);
      const index = Math.min(tabs.length - 1, Math.max(0, Math.floor(p * tabs.length)));
      if (index !== current) select(index, false, true);
    };
    window.addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });

    pipelineApi = {
      goTo(index) {
        if (pinned) {
          select(index, false, true);
          scrollToStage(index, true);
        } else {
          section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
          select(index, false, true);
        }
      },
    };
  }
});

// Stagger indices for the agent flows.
document.querySelectorAll(".flow").forEach((list) => {
  [...list.children].forEach((li, i) => li.style.setProperty("--i", i));
});

// The skills filter: type a tool and the matching ones light up.
const filter = document.querySelector(".filter");
const input = document.querySelector("#skill-filter");
const count = document.querySelector("#skill-count");
const stack = document.querySelector(".stack");
if (filter && input && stack) {
  filter.hidden = false;
  const items = [...stack.querySelectorAll("li")];
  const rows = [...stack.querySelectorAll(".stack__row")];
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    stack.toggleAttribute("data-filtering", q.length > 0);
    let n = 0;
    items.forEach((li) => {
      const hit = q.length > 0 && li.textContent.toLowerCase().includes(q);
      li.classList.toggle("is-match", hit);
      if (hit) n += 1;
    });
    rows.forEach((row) => row.classList.toggle("has-match", !!row.querySelector(".is-match")));
    count.textContent = q ? (n ? `${n} ${n === 1 ? "match" : "matches"}` : "Not on the list yet") : "";
  });
}

// Copy the email address.
document.querySelectorAll("[data-copy]").forEach((btn) => {
  if (!navigator.clipboard) return;
  btn.hidden = false;
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = "Copied";
      btn.setAttribute("data-done", "");
    } catch {
      btn.textContent = "Copy failed";
    }
    setTimeout(() => { btn.textContent = "Copy"; btn.removeAttribute("data-done"); }, 1800);
  });
});

// Light and dark theme switch. The choice is remembered; the first visit follows the system setting.
const themeButton = document.querySelector(".theme-toggle");
if (themeButton) {
  const current = () => (root.getAttribute("data-theme") === "light" ? "light" : "dark");
  const sync = () => themeButton.setAttribute("aria-label", current() === "light" ? "Switch to dark theme" : "Switch to light theme");
  const apply = (theme) => {
    root.setAttribute("data-theme", theme);
    try { localStorage.setItem("theme", theme); } catch { /* private mode: the choice just will not persist */ }
    sync();
  };
  sync();
  themeButton.addEventListener("click", () => {
    const next = current() === "light" ? "dark" : "light";
    if (document.startViewTransition && !reduceMotion) document.startViewTransition(() => apply(next));
    else apply(next);
  });
}


// The work diagrams: select a step and the path lights up to it.
document.querySelectorAll(".dx").forEach((dx) => {
  const steps = [...dx.querySelectorAll(".dnode, .dim")];
  const detail = dx.querySelector(".dx__detail-text");
  const radarParts = [...dx.querySelectorAll(".radar__pt, .radar__axis, .radar__label")];
  let timer = 0;
  let idle = 0;
  const show = (i) => {
    steps.forEach((s, k) => {
      s.classList.toggle("is-done", k < i);
      s.querySelector("button")?.setAttribute("aria-pressed", String(k === i));
    });
    radarParts.forEach((p) => p.classList.toggle("is-on", Number(p.dataset.i) === i));
    const more = steps[i]?.querySelector(".dnode__more");
    if (detail && more) detail.innerHTML = `<strong>${steps[i].querySelector(".dnode__name").textContent}</strong>${more.textContent}`;
  };
  const run = () => {
    clearInterval(timer);
    let i = 0;
    show(0);
    timer = setInterval(() => {
      i += 1;
      if (i >= steps.length + 1) { i = 0; show(0); return; }
      if (i >= steps.length) { return; }
      show(i);
    }, 1300);
  };
  steps.forEach((s, i) => {
    s.querySelector("button")?.addEventListener("click", () => {
      clearInterval(timer); clearTimeout(idle);
      show(i);
      if (!reduceMotion) idle = setTimeout(() => { if (!dx.hidden) run(); }, 9000);
    });
  });
  dx.querySelectorAll(".radar__pt").forEach((p) => p.addEventListener("click", () => show(Number(p.dataset.i))));
  show(0);
  if (!reduceMotion) {
    new MutationObserver(() => { if (!dx.hidden) run(); else { clearInterval(timer); clearTimeout(idle); } }).observe(dx, { attributes: true, attributeFilter: ["hidden"] });
  }
  dx.runFlow = run;
});
const dxPanels = document.querySelector(".dx-panels");
if (dxPanels && !reduceMotion && "IntersectionObserver" in window) {
  const once = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    once.disconnect();
    dxPanels.querySelector(".dx:not([hidden])")?.runFlow?.();
  }, { threshold: 0.35 });
  once.observe(dxPanels);
}

// The reviewer's call.
document.querySelectorAll("[data-gate]").forEach((gate) => {
  const dx = gate.closest(".dx");
  const result = gate.querySelector(".gate__result");
  const text = {
    ok: "Approved: the allocation and ASC 606 outputs are released, and the reviewer owns the judgment.",
    flag: "Flagged: the figure goes back to the contract details and is checked again. Nothing is released.",
  };
  const btns = [...gate.querySelectorAll("[data-gate-set]")];
  result.textContent = text.ok;
  btns.forEach((b) => b.addEventListener("click", () => {
    btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    dx.classList.toggle("is-flagged", b.dataset.gateSet === "flag");
    result.textContent = text[b.dataset.gateSet];
  }));
});

// Where each tool was used: pick a piece of work and its tools light up.
const uses = document.querySelector(".uses");
const toolStack = document.querySelector(".stack");
if (uses && toolStack) {
  uses.hidden = false;
  const toolItems = [...toolStack.querySelectorAll("li")];
  const toolRows = [...toolStack.querySelectorAll(".stack__row")];
  const toolCount = document.querySelector("#skill-count");
  const useBtns = [...uses.querySelectorAll(".uses__btn")];
  const paint = (names) => {
    toolStack.toggleAttribute("data-filtering", names.length > 0);
    let n = 0;
    toolItems.forEach((li) => {
      const hit = names.includes(li.textContent.trim());
      li.classList.toggle("is-match", hit);
      if (hit) n += 1;
    });
    toolRows.forEach((row) => row.classList.toggle("has-match", !!row.querySelector(".is-match")));
    if (toolCount) toolCount.textContent = names.length ? `${n} tools` : "";
  };
  useBtns.forEach((b) => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    useBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === b && on)));
    const box = document.querySelector("#skill-filter");
    if (box) box.value = "";
    paint(on ? b.dataset.uses.split("|") : []);
  }));
  document.querySelector("#skill-filter")?.addEventListener("input", () => useBtns.forEach((x) => x.setAttribute("aria-pressed", "false")));
}
