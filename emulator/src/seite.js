/* WASP CHOPPER: was nur diese Seite bewegt */
{
/* die Stimme aus dem ersten Fenster: derselbe Spieler wie bei den Tasten weiter unten */
{ const knopf = document.getElementById("heroPlay"), play = document.getElementById("taPlay");
  knopf.addEventListener("click", () => play.click());
  new MutationObserver(() => knopf.setAttribute("aria-pressed", !/^(Abspielen|Play)$/.test(play.textContent.trim()))).observe(play, { childList: true, characterData: true, subtree: true }); }

/* der Zähler unten: so oft wurde die Firmware bei GitHub geladen, über alle Versionen. Ohne Antwort bleibt er weg */
{ const box = document.getElementById("zahl");
  new IntersectionObserver((seen, o) => { if (!seen.some((e) => e.isIntersecting)) return; o.disconnect();
    fetch("https://api.github.com/repos/polo317-wav/wasp-chopper/releases?per_page=100").then((r) => r.json()).then((all) => {
      const n = all.flatMap((r) => r.assets).filter((a) => a.name.endsWith(".fwsc")).reduce((sum, a) => sum + a.download_count, 0); if (!n) return;
      const z = box.querySelector("span"); z.setAttribute("role", "img"); z.setAttribute("aria-label", String(n)); z.innerHTML = [...String(n).padStart(6, "0")].map((c) => `<i aria-hidden="true">${c}</i>`).join(""); box.hidden = false;
    }).catch(() => {}); }, { rootMargin: "400px" }).observe(document.querySelector(".foot")); }
}
