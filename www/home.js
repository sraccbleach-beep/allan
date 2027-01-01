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

  // Power ranking: average Game Score sa huling 3 araw na may tapos na laro
  let ranked = "", ranking = false, powerAt = 0;
  async function power() {
    const done = games().filter(g => g.gameStatus === 3 && Date.parse(g.gameDateTimeUTC) <= Date.now());
    const days = [...new Set(done.map(day))].sort().slice(-3);
    const ids = done.filter(g => days.includes(day(g))).map(g => g.gameId);
    if ($("home").style.display === "none" || ranking || !ids.length || ids.join() === ranked || Date.now() < powerAt) return;
    powerAt = Date.now() + 120000;
    ranking = true;
    const boxes = await Promise.all(ids.map(id => fetch(`/api/boxscore?gameId=${id}`).then(r => r.ok ? r.json() : null).catch(() => null)));
    const P = {};
    boxes.forEach(b => [b?.game?.awayTeam, b?.game?.homeTeam].forEach(t => (t?.players || []).forEach(p => {
      if (p.played !== "1") return;
      const s = p.statistics;
      const gs = s.points + .4 * s.fieldGoalsMade - .7 * s.fieldGoalsAttempted - .4 * (s.freeThrowsAttempted - s.freeThrowsMade) + .7 * s.reboundsOffensive + .3 * s.reboundsDefensive + s.steals + .7 * s.assists + .7 * s.blocks - .4 * s.foulsPersonal - s.turnovers;
      const q = P[p.personId] || (P[p.personId] = { id: p.personId, name: p.nameI, tri: t.teamTricode, sum: 0, n: 0 });
      q.sum += gs; q.n++;
    })));
    const top = Object.values(P).sort((a, b) => b.sum / b.n - a.sum / a.n).slice(0, 10);
    if (top.length) $("homeRank").innerHTML = `<h2>Power ranking</h2><p>Average Game Score, last ${days.length} game days</p><div>${top.map((p, i) => `<span><b>${i + 1}</b><img class="f" alt="" src="https://cdn.nba.com/headshots/nba/latest/260x190/${p.id}.png"><img class="t" alt="" src="${logo(p.tri)}"><em>${(p.sum / p.n).toFixed(1)}</em>${p.name}</span>`).join("")}</div>`;
    if (boxes.every(Boolean)) ranked = ids.join();
    ranking = false;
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
    if (d) { chosen = d.dataset.day; draw(); }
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
  setInterval(() => { draw(); power(); summary(); }, 2000);
})();
