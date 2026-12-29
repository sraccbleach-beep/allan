// Home screen: listahan ng laro. Pindot sa laro = bukas ang picks.
(function () {
  const $ = id => document.getElementById(id);
  document.head.insertAdjacentHTML("beforeend", `<style>
  #home{position:fixed;inset:0;z-index:10400;background:#000;color:#fff;overflow-y:auto;padding:calc(12px + env(safe-area-inset-top)) 12px calc(12px + env(safe-area-inset-bottom))}
  #homeDays{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid #27272a;margin-bottom:12px}
  #homeDays button{background:none;border:0;border-bottom:3px solid transparent;color:#a1a1aa;font-weight:700;padding:10px 14px;white-space:nowrap}
  #homeDays button.on{color:#f5c518;border-color:#f5c518}
  #home h2{font-size:20px;margin:0 0 10px}
  .hg{display:flex;width:100%;text-align:left;background:none;color:#fff;border:1px solid #27272a;border-radius:12px;padding:14px;margin-bottom:8px;align-items:center}
  .hg-t{flex:1}
  .hg-r{display:flex;align-items:center;gap:12px;padding:5px 0;font-size:22px}
  .hg-r img{width:38px;height:38px;object-fit:contain}
  .hg-r small{display:block;font-size:12px;color:#71717a}
  .hg-i{text-align:right;font-weight:800;font-size:15px}
  .hg-i small{display:block;color:#f5c518;font-size:12px;margin-top:4px}
  </style>`);
  document.body.insertAdjacentHTML("beforeend", `<div id="home"><div id="homeDays"></div><h2>Games</h2><div id="homeList"></div></div>`);
  const day = g => new Date(g.gameDateTimeUTC).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const slug = a => ({ NOP: "no", UTA: "utah", GSW: "gs", NYK: "ny", SAS: "sa", WAS: "wsh" }[a] || String(a).toLowerCase());
  let chosen = "", last = "";

  function draw() {
    if ($("home").style.display === "none") return;
    const all = [...(window.allSlateCache || [])].sort((a, b) => Date.parse(a.gameDateTimeUTC) - Date.parse(b.gameDateTimeUTC));
    const days = [...new Set(all.map(day))];
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
    if (!days.includes(chosen)) chosen = days.find(d => d >= today) || days[days.length - 1];
    const tabs = days.map(d => `<button data-day="${d}" class="${d === chosen ? "on" : ""}">${new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}</button>`).join("");
    const cards = all.filter(g => day(g) === chosen).map(g => {
      const row = t => `<div class="hg-r"><img alt="" src="https://a.espncdn.com/i/teamlogos/nba/500/${slug(t.teamTricode)}.png"><div>${g.gameStatus === 1 ? `${t.wins ?? 0}-${t.losses ?? 0}` : Number(t.score) || 0}<small>${t.teamName || t.teamTricode}</small></div></div>`;
      const when = g.gameStatus === 3 ? "Final" : g.gameStatus === 2 ? (g.gameStatusText || "LIVE") : new Date(g.gameDateTimeUTC).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
      const n = (modelPicks[g.gameId] || []).filter(x => !x.void).length;
      return `<button class="hg" data-gid="${g.gameId}"><div class="hg-t">${row(g.awayTeam)}${row(g.homeTeam)}</div><div class="hg-i">${when}${n ? `<small>🎯 ${n} picks</small>` : ""}</div></button>`;
    }).join("");
    const html = tabs + cards;
    if (html === last) return;
    last = html;
    $("homeDays").innerHTML = tabs;
    $("homeList").innerHTML = cards || "Wala pang laro.";
  }

  window.showHome = () => { $("home").style.display = ""; draw(); };
  $("home").onclick = e => {
    const d = e.target.closest("[data-day]"), g = e.target.closest("[data-gid]");
    if (d) { chosen = d.dataset.day; draw(); }
    if (g) { selectedGameId = g.dataset.gid; $("feedBtn").onclick(); $("home").style.display = "none"; }
  };
  $("feedClose").style.display = "";
  $("feedClose").onclick = window.showHome;
  // Pindot sa team sa taas = stats ng team
  $("feedHero").addEventListener("click", e => {
    const side = e.target.closest(".rf-side");
    if (side) $("feedTabs").querySelector(`[data-tab="${side.classList.contains("home") ? "HOME" : "AWAY"}"]`).click();
  });
  draw();
  setInterval(draw, 2000);
})();
