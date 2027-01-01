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
  #homeDays{align-items:center}#homeDays label{position:relative;font-size:22px;padding:8px}
  #homeDays label input{position:absolute;inset:0;opacity:0;width:100%}
  #homeDays button small{display:block;font-size:11px;font-weight:400}
  #homeList{display:grid;grid-auto-flow:column;grid-template-rows:repeat(4,auto);grid-auto-columns:62%;overflow-x:auto}
  #homeList .hg{display:block;position:relative;margin:0;border-radius:0;padding:8px 10px}
  #homeList .hg-r{gap:8px;font-size:19px}#homeList .hg-r img{width:32px;height:32px}
  .hg-r i{width:10px;font-size:9px;font-style:normal}.hg-r.lost{opacity:.45}
  #homeList .hg-i{position:absolute;top:10px;right:10px;font-size:13px}
  #homeRank h2{margin:24px 0 0}#homeRank p{font-size:11px;color:#71717a;margin-bottom:8px}
  #homeRank div{display:grid;grid-template-columns:repeat(5,1fr);gap:10px 4px}
  #homeRank span{position:relative;text-align:center;font-size:10px}
  #homeRank .f{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:50%;background:#27272a}
  #homeRank .t{position:absolute;right:0;top:0;width:20px}
  #homeRank b{position:absolute;left:0;top:0;color:#f5c518;font-size:14px}
  #homeRank em{display:block;font-style:normal;font-weight:900;font-size:13px}
  #feedBetBar{text-align:right!important;padding:4px 12px!important}
  #feedAddBet{width:auto!important;min-height:0!important;padding:6px 14px!important;font-size:12px!important;border-radius:8px!important}
  #homeRank i{display:block;font-style:normal;color:#10b981;font-weight:800}#homeRank em{color:#f5c518}
  #homeRank div{row-gap:16px}#homeRank i.ours{color:#f5c518}
  #topWhy{position:fixed;inset:0;z-index:10450;background:rgba(0,0,0,.75);display:flex;align-items:flex-end}
  #topWhy section{width:100%;max-height:80vh;overflow-y:auto;background:#111113;border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom))}
  #topWhy h3{color:#f5c518;margin:4px 0 10px}#topWhy ul{padding-left:18px;line-height:1.8;font-size:14px}
  #topWhy button{background:#27272a;color:#fff;border:0;border-radius:10px;padding:11px 18px;font-weight:800;margin-top:12px}
  </style>`);
  document.body.insertAdjacentHTML("beforeend", `<div id="home"><div id="homeDays"></div><h2>Games</h2><p id="homeSum" style="color:#f5c518;font-weight:800;margin-bottom:8px"></p><div id="homeList"></div><div id="homeRank"></div></div>`);
  const day = g => new Date(g.gameDateTimeUTC).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const slug = a => ({ NOP: "no", UTA: "utah", GSW: "gs", NYK: "ny", SAS: "sa", WAS: "wsh" }[a] || String(a).toLowerCase());
  let chosen = "", last = "";

  const fmt = (d, o) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  const games = () => window.allGamesCache?.length ? window.allGamesCache : (window.allSlateCache || []);
  const logo = t => `https://a.espncdn.com/i/teamlogos/nba/500/${slug(t)}.png`;

  function draw() {
    if ($("home").style.display === "none") return;
    const all = games();
    const days = [...new Set(all.map(day))].sort();
    if (!days.length) { $("homeList").textContent = "Loading games..."; return; }
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
    if (!days.includes(chosen)) chosen = days.find(d => d >= (chosen || today)) || days[days.length - 1];
    const at = days.indexOf(chosen), from = Math.max(0, at - 2);
    const tabs = `<label>📅<input type="date" id="homeCal" min="${days[0]}" max="${days[days.length - 1]}" value="${chosen}"></label>` +
      days.slice(from, from + 5).map(d => `<button data-day="${d}" class="${d === chosen ? "on" : ""}"><small>${fmt(d, { month: "short", day: "numeric" })}</small>${fmt(d, { weekday: "short" })}</button>`).join("");
    const cards = all.filter(g => day(g) === chosen).sort((a, b) => Date.parse(a.gameDateTimeUTC) - Date.parse(b.gameDateTimeUTC)).map(g => {
      const a = g.awayTeam, h = g.homeTeam, done = g.gameStatus === 3;
      const row = (t, o) => `<div class="hg-r${done && Number(t.score) < Number(o.score) ? " lost" : ""}"><i>${done && Number(t.score) > Number(o.score) ? "▶" : ""}</i><img alt="" src="${logo(t.teamTricode)}"><div>${g.gameStatus === 1 ? `${t.wins ?? 0}-${t.losses ?? 0}` : Number(t.score) || 0}<small>${t.teamName || t.teamTricode || "TBD"}</small></div></div>`;
      const when = done ? "Final" : g.gameStatus === 2 ? (g.gameStatusText || "LIVE") : new Date(g.gameDateTimeUTC).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
      const n = (modelPicks[g.gameId] || []).filter(x => !x.void).length;
      return `<button class="hg" data-gid="${g.gameId}">${row(a, h)}${row(h, a)}<div class="hg-i">${when}${n ? `<small>🎯 ${n}</small>` : ""}</div></button>`;
    }).join("");
    if (tabs + cards === last) return;
    last = tabs + cards;
    $("homeDays").innerHTML = tabs;
    $("homeList").innerHTML = cards || "No games.";
    $("homeCal").onchange = e => { if (e.target.value) { chosen = e.target.value; draw(); } };
  }

  // Top 10 recommended picks ng napiling araw; pindot = paliwanag
  const logCache = {};
  let topList = [], topKey = "", topBusy = false;
  const statName = s => s === "TPM" ? "3PM" : s;
  function history(x, logs) {
    const parts = { PRA: ["PTS", "REB", "AST"], PR: ["PTS", "REB"], PA: ["PTS", "AST"], RA: ["REB", "AST"], SB: ["STL", "BLK"] }[x.stat] || [x.stat];
    const cut = x.game.gameDateTimeUTC.slice(0, 10);
    return (logs?.labels || []).map((l, i) => [String(l), i]).filter(r => r[0].slice(0, 10) < cut).sort((a, b) => b[0].localeCompare(a[0]))
      .map(r => parts.reduce((m, k) => m + (logs[k]?.[r[1]] || 0), 0));
  }
  const hits = (x, a) => a.filter(v => x.side === "UNDER" ? v < x.line : v > x.line).length;

  // Record ng recommended picks (hindi kasama ang lean), naiipon sa phone
  let record = {};
  try { record = JSON.parse(localStorage.getItem("nbaPickResults")) || {}; } catch (e) {}
  const recTried = {};
  async function syncRecord() {
    const pend = [];
    games().filter(g => g.gameStatus === 3).forEach(g => (modelPicks[g.gameId] || []).filter(x => !x.void && !x.lean).forEach(x => {
      const k = [g.gameId, x.personId, x.stat, x.line, x.side || "OVER"].join("|");
      if (!(k in record)) pend.push({ x, k, id: g.gameId });
    }));
    const ids = [...new Set(pend.map(p => p.id))].filter(id => !(Date.now() - recTried[id] < 120000)).slice(0, 6);
    await Promise.all(ids.map(async id => {
      recTried[id] = Date.now();
      const r = await fetch(`/api/boxscore?gameId=${id}`).catch(() => null);
      if (!r?.ok) return;
      const b = (await r.json()).game, players = [...b.awayTeam.players, ...b.homeTeam.players];
      pend.filter(p => p.id === id).forEach(({ x, k }) => {
        const p = players.find(y => nameKey(y.name) === nameKey(x.name));
        let res = null; // DNP o push: hindi binibilang
        if (p && p.played === "1") {
          const t = p.statistics, P = t.points, R = t.reboundsTotal, A = t.assists;
          const cur = { PTS: P, REB: R, AST: A, TPM: t.threePointersMade, STL: t.steals, BLK: t.blocks, PRA: P + R + A, PR: P + R, PA: P + A, RA: R + A, SB: t.steals + t.blocks }[x.stat];
          if (cur !== undefined && cur !== Number(x.line)) res = x.side === "UNDER" ? cur < x.line : cur > x.line;
        }
        record[k] = res;
      });
    }));
    try { localStorage.setItem("nbaPickResults", JSON.stringify(record)); } catch (e) {}
  }
  function ours(id) {
    const r = Object.entries(record).filter(([k, v]) => v !== null && k.split("|")[1] === String(id)).map(e => e[1]);
    return r.length ? `${r.filter(Boolean).length}/${r.length}` : "";
  }

  async function top10() {
    if ($("home").style.display === "none" || topBusy) return;
    await syncRecord();
    if (topBusy) return;
    const list = games().filter(g => day(g) === chosen).flatMap(g => (modelPicks[g.gameId] || []).filter(x => !x.void).map(x => ({ ...x, game: g })));
    const key = chosen + Object.keys(record).length + list.map(x => x.personId + x.stat + x.line).join();
    if (key === topKey) return;
    topBusy = true;
    // Kung may chance na galing sa website, top 10 lang ang kukunan ng game log
    const pool = list.every(x => x.prob != null) ? [...list].sort((a, b) => b.prob - a.prob).slice(0, 10) : list;
    if (pool.length) $("homeRank").innerHTML = `<h2>Top 10 picks</h2><p>Loading...</p>`;
    for (let n = 0; n < pool.length; n += 6) await Promise.all(pool.slice(n, n + 6).map(async x => {
      logCache[x.personId] = logCache[x.personId] || await fetchEspnSeasonLog(x.name, x.personId).catch(() => null);
      x.vals = history(x, logCache[x.personId]);
      const l10 = x.vals.slice(0, 10);
      x.score = x.prob ?? (l10.length >= 5 ? hits(x, l10) / l10.length * 100 : 0);
    }));
    topList = pool.sort((a, b) => b.score - a.score).slice(0, 10);
    $("homeRank").innerHTML = topList.length ? `<h2>Top 10 picks</h2><p>Green = last 10 games • 🎯 = our recommended picks that hit. Tap for details.</p><div>${topList.map((x, i) => `<span data-top="${i}"><b>${i + 1}</b><img class="f" alt="" src="https://a.espncdn.com/i/headshots/nba/players/full/${Number(x.personId)}.png"><img class="t" alt="" src="${logo(x.team)}"><em>${x.side === "UNDER" ? "U" : "O"} ${x.line} ${statName(x.stat)}</em>${x.name}<i>${x.vals.length ? `${hits(x, x.vals.slice(0, 10))}/${x.vals.slice(0, 10).length} hit` : ""}</i>${ours(x.personId) ? `<i class="ours">🎯 ${ours(x.personId)}</i>` : ""}</span>`).join("")}</div>` : "";
    topKey = key;
    topBusy = false;
  }

  function why(n) {
    const x = topList[n];
    const line = (k, c) => { const a = x.vals.slice(0, c); return a.length ? `<li>${k}: hit ${hits(x, a)} of ${a.length}</li>` : ""; };
    const avg = x.vals.slice(0, 10).reduce((m, v) => m + v, 0) / Math.min(10, x.vals.length || 1);
    let box = $("topWhy");
    if (!box) { $("home").insertAdjacentHTML("beforeend", `<div id="topWhy"></div>`); box = $("topWhy"); }
    box.innerHTML = `<section><small>#${n + 1}${x.lean ? " • LEAN (not in record)" : ""}</small><h2>${x.name}</h2><h3>${x.side || "OVER"} ${x.line} ${statName(x.stat)}${x.odds ? ` @ ${Number(x.odds).toFixed(2)}` : ""}</h3>
      <ul><li><b>Our recommended picks on him: ${ours(x.personId) ? ours(x.personId) + " hit" : "no finished results yet"}</b></li>${x.prob != null ? `<li>Chance: ${Math.round(x.prob)}%</li>` : ""}${line("Last 5", 5)}${line("Last 10", 10)}${line("Season", 999)}${x.vals.length ? `<li>Last 10 average: ${avg.toFixed(1)}</li><li>Recent: ${x.vals.slice(0, 10).join(", ")}</li>` : ""}${x.proj != null ? `<li>Projection: ${Number(x.proj).toFixed(1)}</li>` : ""}${(x.notes || []).map(t => `<li>${t}</li>`).join("")}</ul>
      <button data-gid="${x.game.gameId}">Open game</button> <button data-shut="1">Close</button></section>`;
  }

  // Buod ng picks sa napiling araw (tapos na laro lang)
  const boxes = {};
  const tried = {};
  async function summary() {
    if ($("home").style.display === "none") return;
    const done = games().filter(g => day(g) === chosen && g.gameStatus === 3 && modelPicks[g.gameId]);
    await Promise.all(done.filter(g => !boxes[g.gameId] && !(Date.now() - tried[g.gameId] < 120000)).map(async g => {
      tried[g.gameId] = Date.now();
      const r = await fetch(`/api/boxscore?gameId=${g.gameId}`).catch(() => null);
      if (r?.ok) boxes[g.gameId] = (await r.json()).game;
    }));
    let hit = 0, total = 0;
    done.forEach(g => {
      const players = [boxes[g.gameId]?.awayTeam, boxes[g.gameId]?.homeTeam].flatMap(t => t?.players || []);
      modelPicks[g.gameId].filter(x => !x.void && !x.lean).forEach(x => {
        const p = players.find(y => nameKey(y.name) === nameKey(x.name));
        if (!p || p.played !== "1") return;
        const t = p.statistics, P = t.points, R = t.reboundsTotal, A = t.assists;
        const cur = { PTS: P, REB: R, AST: A, TPM: t.threePointersMade, STL: t.steals, BLK: t.blocks, PRA: P + R + A, PR: P + R, PA: P + A, RA: R + A }[x.stat];
        if (cur === undefined || cur === Number(x.line)) return;
        total++;
        if (x.side === "UNDER" ? cur < x.line : cur > x.line) hit++;
      });
    });
    $("homeSum").textContent = total ? `🎯 Picks: ${hit}/${total} hit` : "";
  }

  window.showHome = () => { $("home").style.display = ""; draw(); };
  $("home").onclick = e => {
    const d = e.target.closest("[data-day]"), g = e.target.closest("[data-gid]");
    const t = e.target.closest("[data-top]");
    if (t) why(Number(t.dataset.top));
    if (e.target.dataset.shut || e.target.id === "topWhy" || g) $("topWhy")?.remove();
    if (d) { chosen = d.dataset.day; draw(); top10(); }
    if (g) { selectedGameId = window.pinnedGame = g.dataset.gid;
      if (!(window.allSlateCache || []).some(x => x.gameId === selectedGameId)) window.allSlateCache = [...(window.allSlateCache || []), games().find(x => x.gameId === selectedGameId)]; $("feedBtn").onclick(); $("home").style.display = "none"; }
  };
  $("feedClose").style.display = "";
  $("feedClose").onclick = window.showHome;
  // Pindot sa team sa taas = stats ng team
  $("feedHero").addEventListener("click", e => {
    const side = e.target.closest(".rf-side");
    if (side) $("feedTabs").querySelector(`[data-tab="${side.classList.contains("home") ? "HOME" : "AWAY"}"]`).click();
  });
  draw();
  setInterval(() => { draw(); top10(); summary(); }, 2000);
})();
