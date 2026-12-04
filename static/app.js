/* MINTS Explorer — client behaviour: theme, palette search, live explorer,
   live index search, random mineral, photo tabs + lightbox (kept). */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtFormula = (f) =>
    esc(f)
      .replace(/\s*(\d+(?:\.\d+)?[+-]?)\s*/g, "$1")
      .replace(/\d+(?:\.\d+)?[+-]?/g, "<sub>$&</sub>");
  const enc = (u) => encodeURI(u || "").replace(/&/g, "%26");

  /* ------------------------------------------------------------ theme */
  const metaTheme = $('meta[name="theme-color"]');
  const syncThemeMeta = () => {
    if (metaTheme)
      metaTheme.setAttribute(
        "content",
        document.documentElement.dataset.theme === "light" ? "#f5f3ec" : "#07070a"
      );
  };
  const themeToggle = $("#theme-toggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const html = document.documentElement;
      const next = html.dataset.theme === "light" ? "dark" : "light";
      html.classList.add("theme-anim");
      html.dataset.theme = next;
      try {
        localStorage.setItem("mints-theme", next);
      } catch (e) {}
      syncThemeMeta();
      setTimeout(() => html.classList.remove("theme-anim"), 420);
    });
  }
  syncThemeMeta();

  /* ------------------------------------------------------------ palette */
  const palette = $("#palette");
  const paletteInput = $("#palette-input");
  const paletteResults = $("#palette-results");
  let paletteItems = [];
  let paletteSel = 0;
  let searchTimer = null;

  function openPalette() {
    if (!palette) return;
    palette.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => paletteInput && paletteInput.focus(), 30);
  }

  function closePalette() {
    if (!palette) return;
    palette.hidden = true;
    document.body.style.overflow = "";
    if (paletteInput) paletteInput.value = "";
    if (paletteResults) paletteResults.innerHTML = "";
  }

  function renderPalette(results) {
    paletteItems = results;
    paletteSel = 0;
    if (!results.length) {
      paletteResults.innerHTML =
        '<div class="px-5 py-6 text-sm text-muted">No mineral matches that.</div>';
      return;
    }
    paletteResults.innerHTML = results
      .map(
        (r, i) =>
          `<a class="palette-item ${i === 0 ? "is-sel" : ""}" href="${esc(r.url)}" data-i="${i}">
             <span class="font-display text-[16px]">${esc(r.name)}</span>
             <small>${esc(r.crystal_system || "—")}</small>
           </a>`
      )
      .join("");
  }

  function markSelection() {
    $$(".palette-item", paletteResults).forEach((el, i) => {
      el.classList.toggle("is-sel", i === paletteSel);
    });
  }

  async function search(q) {
    if (!q.trim()) {
      paletteResults.innerHTML =
        '<div class="px-5 py-6 text-sm text-muted">Type a mineral name, a formula, or an optical property.</div>';
      return;
    }
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      renderPalette(data.results || []);
    } catch (e) {
      paletteResults.innerHTML = '<div class="px-5 py-6 text-sm text-muted">Search is unavailable.</div>';
    }
  }

  const trigger = $("#search-open");
  if (trigger) trigger.addEventListener("click", openPalette);

  if (palette) {
    $$("[data-close]", palette).forEach((el) => el.addEventListener("click", closePalette));
    paletteInput.addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      const q = e.target.value;
      searchTimer = setTimeout(() => search(q), 160);
    });
    paletteInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        paletteSel = Math.min(paletteSel + 1, paletteItems.length - 1);
        markSelection();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        paletteSel = Math.max(paletteSel - 1, 0);
        markSelection();
      } else if (e.key === "Enter" && paletteItems[paletteSel]) {
        window.location.href = paletteItems[paletteSel].url;
      }
    });
  }

  /* ----------------------------------------------------------- explorer */
  const explorer = $("#explorer");
  if (explorer) {
    const state = { system: "", has_images: "" };
    const countEl = $("#explorer-count");
    const linkEl = $("#explorer-link");

    function plateHTML(m) {
      const media = m.thumbnail_url
        ? `<img src="${enc(m.thumbnail_url)}" alt="${esc(m.name)} photomicrograph" loading="lazy" decoding="async">`
        : `<span class="flex h-full w-full items-center justify-center bg-well font-display text-6xl text-dim">${esc((m.name || "?")[0])}</span>`;
      return `<a href="${esc(m.url)}" class="plate" style="--tint: #d8a24a">
        <div class="plate-media">
          ${media}
          <span class="plate-count">${m.image_count} photos</span>
        </div>
        <div class="plate-body">
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="font-display text-[19px] leading-tight">${esc(m.name)}</h3>
            <span class="font-mono text-[9.5px] uppercase tracking-[0.16em] text-dim">${esc(m.crystal_system || "—")}</span>
          </div>
          <p class="formula mt-1.5 truncate font-mono text-[10.5px] tracking-wide text-muted">${m.formula ? fmtFormula(m.formula) : ""}</p>
        </div>
      </a>`;
    }

    async function load() {
      const params = new URLSearchParams();
      Object.entries(state).forEach(([k, v]) => v && params.set(k, v));
      try {
        const res = await fetch(`/api/minerals?${params.toString()}`);
        const data = await res.json();
        const list = (data.minerals || []).slice(0, 8);
        explorer.innerHTML = list.length
          ? list.map(plateHTML).join("")
          : '<p class="text-sm text-muted">Nothing matches those filters.</p>';
        countEl.textContent = `${data.count} mineral${data.count === 1 ? "" : "s"} match`;
        const q = new URLSearchParams();
        Object.entries(state).forEach(([k, v]) => v && q.set(k, v));
        linkEl.href = `/minerals?${q.toString()}`;
      } catch (e) {
        explorer.innerHTML = '<p class="text-sm text-muted">The API is unavailable right now.</p>';
      }
    }

    $$("[data-filter]", explorer.parentElement).forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.filter;
        const val = btn.dataset.value;
        state[key] = val;
        $$(`[data-filter="${key}"]`).forEach((b) => b.classList.toggle("is-active", b === btn));
        load();
      });
    });

    load();
  }

  /* ------------------------------------------------------- random button */
  $$("[data-random]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      try {
        const res = await fetch("/api/random");
        const m = await res.json();
        if (m.url) window.location.href = m.url;
        else window.location.href = "/minerals";
      } catch (e) {
        window.location.href = "/minerals";
      }
    })
  );

  /* ------------------------------------------------- live index search */
  const qInput = $("#q");
  const grid = $("#grid");
  if (qInput && grid) {
    const countEl = $("#result-count");
    const emptyNote = $("#empty-note");
    const filterForm = $("#filter-form");
    const searchForm = $("#search-form");
    let timer = null;

    function plateHTML(m) {
      const media = m.thumbnail_url
        ? `<img src="${enc(m.thumbnail_url)}" alt="${esc(m.name)} photomicrograph" loading="lazy" decoding="async">`
        : `<span class="flex h-full w-full items-center justify-center bg-well font-display text-6xl text-dim">${esc((m.name || "?")[0])}</span>`;
      return `<a href="${esc(m.url)}" class="plate" style="--tint: #d8a24a">
        <div class="plate-media">
          ${media}
          <span class="plate-count">${m.image_count} photos</span>
        </div>
        <div class="plate-body">
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="font-display text-[19px] leading-tight">${esc(m.name)}</h3>
            <span class="font-mono text-[9.5px] uppercase tracking-[0.16em] text-dim">${esc(m.crystal_system || "—")}</span>
          </div>
          <p class="formula mt-1.5 line-clamp-2 font-mono text-[10.5px] leading-relaxed tracking-wide text-muted">${m.formula ? fmtFormula(m.formula) : ""}</p>
        </div>
      </a>`;
    }

    qInput.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const params = new URLSearchParams();
        const q = qInput.value.trim();
        if (q) params.set("q", q);
        if (filterForm) {
          const sys = filterForm.querySelector('select[name="system"]');
          const him = filterForm.querySelector('select[name="has_images"]');
          if (sys && sys.value) params.set("system", sys.value);
          if (him && him.value) params.set("has_images", him.value);
        }
        if (searchForm) {
          const letter = searchForm.querySelector('input[name="letter"]');
          if (letter && letter.value) params.set("letter", letter.value);
        }
        try {
          const res = await fetch("/api/minerals?" + params.toString());
          const data = await res.json();
          grid.className = "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
          grid.innerHTML = (data.minerals || []).map(plateHTML).join("");
          if (countEl) countEl.textContent = data.count;
          if (emptyNote) emptyNote.classList.toggle("hidden", data.count > 0);
        } catch (e) { /* server-rendered grid stays */ }
      }, 250);
    });
  }

  /* ------------------------------------------- photo tabs (kept layout) */
  document.querySelectorAll("[data-tabs]").forEach((bar) => {
    const article = bar.closest("article");
    bar.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        bar.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        article.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
        const panel = document.getElementById(btn.dataset.tab);
        if (panel) panel.classList.remove("hidden");
      });
    });
  });

  /* ----------------------------------------------- lightbox (kept layout) */
  const lightbox = $("#lightbox");
  const lbImg = $("#lightbox-img");
  const lbCap = $("#lightbox-cap");

  function openLightbox(src, cap) {
    if (!lightbox) return;
    lbImg.src = src;
    lbImg.alt = cap || "";
    lbCap.textContent = cap || "";
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = "";
    lbImg.src = "";
  }
  window.openLightbox = openLightbox;
  window.closeLightbox = closeLightbox;

  /* ------------------------------------------------------------ keyboard */
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      openPalette();
    }
    if (e.key === "Escape") {
      if (palette && !palette.hidden) closePalette();
      if (lightbox && !lightbox.hidden) closeLightbox();
    }
  });
})();
