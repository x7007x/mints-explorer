/* MINTS Explorer — shared client JS (lightbox lives in mineral.html). */
document.addEventListener('DOMContentLoaded', () => {
  // Keep the stats on the home page fresh from the API.
  document.querySelectorAll('[data-stat]').forEach(async (el) => {
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) return;
      const s = await res.json();
      if (s[el.dataset.stat] !== undefined) el.textContent = s[el.dataset.stat];
    } catch (e) { /* stats already server-rendered; ignore */ }
  });
});
