// Ilagay sa NBA PROPS LAB (hindi sa viewer). Gumagawa ng picks.json na picks lang ang laman.
(function () {
  const btn = document.createElement("button");
  btn.className = "sug-pill";
  btn.textContent = "📤 Publish picks";
  document.getElementById("manualRefreshBtn").before(btn);

  const KEY = "nbaPropsLastPublished";
  let busy = false, warned = false, lastMark = "";
  try {
    const old = localStorage.getItem(KEY) || "";
    if (old.length > 100) localStorage.removeItem(KEY); else lastMark = old; // burahin ang lumang malaking kopya
  } catch (e) {}

  // Saluhin ang mga model lean (walang odds): ipinapakita lang ng website, hindi sine-save
  let leans = {};
  try { leans = JSON.parse(localStorage.getItem("nbaPropsLeans")) || {}; } catch (e) {}
  const keep = saveBoard;
  saveBoard = function (gameId, game, teams, list, isPreGame) {
    keep(gameId, game, teams, list, isPreGame);
    const inGame = [game?.awayTeam?.teamTricode, game?.homeTeam?.teamTricode];
    if (!isPreGame || !safeAltMode || sugFilterStat !== "ALL" || selectedTeam !== "ALL" || !list.length) return;
    if (teams.length !== 2 || !teams.every(t => inGame.includes(t)) || !injuriesLoaded || !playersData.every(p => p.logTried)) return;
    leans[gameId] = { tip: game.gameDateTimeUTC, picks: list.filter(x => !x.odds).map(x => ({
      personId: x.player.personId || "", name: x.player.name, team: x.player.team, stat: x.stat, statLabel: getStatDisplayName(x.stat),
      line: x.line, side: x.side || "OVER", prob: x.prob, proj: x.proj, notes: x.notes, dvp: x.dvp, backtest: true })) };
    Object.keys(leans).forEach(id => { if (Date.parse(leans[id].tip) < Date.now() - 14 * 24 * 3600000) delete leans[id]; });
    try { localStorage.setItem("nbaPropsLeans", JSON.stringify(leans)); } catch (e) {}
  };

  // manual = pinindot mo; kapag hindi, magpapadala lang kung may nagbago
  async function publish(manual) {
    if (busy) return;
    const games = {};
    let count = 0;
    [...(window.allSlateCache || [])].sort((a, b) => String(a.gameId).localeCompare(String(b.gameId))).forEach(g => {
      if (Date.parse(g.gameDateTimeUTC) < Date.now() - 14 * 24 * 3600000) return;
      (modelPicks[g.gameId]?.length ? modelPicks[g.gameId] : leans[g.gameId]?.picks || []).filter(x => !x.void).forEach(x => {
        // Ito LANG ang mga field na lumalabas
        (games[g.gameId] || (games[g.gameId] = [])).push({ personId: x.personId, name: x.name, team: x.team, stat: x.stat, statLabel: x.statLabel, line: x.line, side: x.side || "OVER", locked: !!myLocks[g.gameId],
          lean: !!x.backtest, odds: x.odds, prob: x.prob, proj: x.proj, notes: x.notes, dvp: x.dvp });
        count++;
      });
    });
    if (!count) { if (manual) alert("Walang picks."); return; }
    const body = JSON.stringify({ games });
    // Maikling "fingerprint" lang ang itinatabi para hindi mapuno ang storage
    const mark = `${body.length}:${[...body].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0)}`;
    if (!manual && mark === lastMark) return;
    busy = true;
    btn.disabled = true;
    btn.textContent = "Ipinapadala...";
    let label = "📤 Publish picks";
    try {
      const res = await fetch("http://localhost:8000/api/publish", { method: "POST", body, signal: AbortSignal.timeout(45000) });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error);
      lastMark = mark;
      try { localStorage.removeItem(KEY); localStorage.setItem(KEY, mark); } catch (e) {}
      warned = false;
      if (manual) alert(`✅ Naipadala na ang ${count} picks. Lalabas sa APK sa loob ng ilang minuto.`);
    } catch (err) {
      label = "❌ Publish picks";
      // Sa auto, isang babala lang hanggang gumana ulit
      if (manual || !warned) alert(`❌ Hindi naipadala: ${err.message}`);
      warned = true;
    }
    busy = false;
    btn.disabled = false;
    btn.textContent = label;
  }

  btn.onclick = () => publish(true);
  // Auto: tinitingnan bawat 2 minuto
  setInterval(() => publish(false), 120000);
})();
