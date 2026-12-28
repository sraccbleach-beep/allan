// VIEW-ONLY: data lang ang kinukuha. Walang taya, odds, o record dito.
let injuryMap = {}, injuriesLoaded = false, selectedGameId = null;
const rosterIdCache = {}, seasonLogsCache = {};
let modelPicks = {};
const myLocks = {}, bookLines = {}, autoLines = {}, bookOdds = {}, autoOdds = {};

// Walang server sa phone, kaya diretso sa source ang kuha.
if (window.Capacitor?.isNativePlatform?.()) {
  const cdn = "https://cdn.nba.com/static/json/";
  const web = window.fetch.bind(window);
  window.fetch = (url, opts) => {
    if (!String(url).startsWith("/api/")) return web(url, opts);
    const u = new URL(url, "http://x"), id = u.searchParams.get("gameId");
    const target = {
      "/api/scoreboard": cdn + "liveData/scoreboard/todaysScoreboard_00.json",
      "/api/schedule": cdn + "staticData/scheduleLeagueV2.json",
      "/api/boxscore": cdn + `liveData/boxscore/boxscore_${id}.json`,
      "/api/playbyplay": cdn + `liveData/playbyplay/playbyplay_${id}.json`,
      "/api/injuries": "https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/injuries"
    }[u.pathname];
    return web(target, { ...opts, headers: { Origin: "https://nba.com", Referer: "https://nba.com" } });
  };
}

function nameKey(n) {
  return String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, "").replace(/\s+(jr|sr|ii|iii|iv)$/, "").trim();
}

const ALL_30_TEAMS = [
  { abbr: "ATL", id: 1, name: "Atlanta Hawks" }, { abbr: "BOS", id: 2, name: "Boston Celtics" },
  { abbr: "BKN", id: 17, name: "Brooklyn Nets" }, { abbr: "CHA", id: 30, name: "Charlotte Hornets" },
  { abbr: "CHI", id: 4, name: "Chicago Bulls" }, { abbr: "CLE", id: 5, name: "Cleveland Cavaliers" },
  { abbr: "DAL", id: 6, name: "Dallas Mavericks" }, { abbr: "DEN", id: 7, name: "Denver Nuggets" },
  { abbr: "DET", id: 8, name: "Detroit Pistons" }, { abbr: "GSW", id: 9, name: "Golden State Warriors" },
  { abbr: "HOU", id: 10, name: "Houston Rockets" }, { abbr: "IND", id: 11, name: "Indiana Pacers" },
  { abbr: "LAC", id: 12, name: "LA Clippers" }, { abbr: "LAL", id: 13, name: "Los Angeles Lakers" },
  { abbr: "MEM", id: 29, name: "Memphis Grizzlies" }, { abbr: "MIA", id: 14, name: "Miami Heat" },
  { abbr: "MIL", id: 15, name: "Milwaukee Bucks" }, { abbr: "MIN", id: 16, name: "Minnesota Timberwolves" },
  { abbr: "NOP", id: 3, name: "New Orleans Pelicans" }, { abbr: "NYK", id: 18, name: "New York Knicks" },
  { abbr: "OKC", id: 25, name: "Oklahoma City Thunder" }, { abbr: "ORL", id: 19, name: "Orlando Magic" },
  { abbr: "PHI", id: 20, name: "Philadelphia 76ers" }, { abbr: "PHX", id: 21, name: "Phoenix Suns" },
  { abbr: "POR", id: 22, name: "Portland Trail Blazers" }, { abbr: "SAC", id: 23, name: "Sacramento Kings" },
  { abbr: "SAS", id: 24, name: "San Antonio Spurs" }, { abbr: "TOR", id: 28, name: "Toronto Raptors" },
  { abbr: "UTA", id: 26, name: "Utah Jazz" }, { abbr: "WAS", id: 27, name: "Washington Wizards" }
];

function getRosterIds(tricode) {
  if (!rosterIdCache[tricode]) {
    rosterIdCache[tricode] = (async () => {
      const team = ALL_30_TEAMS.find(t => t.abbr === tricode);
      if (!team) return {};
      const host = ["site", "web", "api", "espn", "com"].join(".");
      const res = await fetch(`https://${host}/apis/site/v2/sports/basketball/nba/teams/${team.id}/roster`);
      const data = await res.json();
      const map = {};
      (data.athletes || []).forEach(a => { map[nameKey(a.fullName)] = { id: a.id, pos: a.position ? a.position.abbreviation : "-" }; });
      return map;
    })().catch(() => { delete rosterIdCache[tricode]; return {}; });
  }
  return rosterIdCache[tricode];
}

async function fetchEspnSeasonLog(playerName, directEspnId = null, forceRefresh = false) {
  const cacheKey = directEspnId ? `id_${directEspnId}` : playerName;
  const hit = seasonLogsCache[cacheKey];
  if (!forceRefresh && hit && Date.now() - hit.fetchedAt < 120000) return hit;

  try {
    const espnSite = ["site", "web", "api", "espn", "com"].join(".");
    let athleteId = directEspnId;

    if (!athleteId) {
      const url = `https://${espnSite}/apis/common/v3/search?query=${encodeURIComponent(playerName)}&limit=10&mode=prefix&type=player&sport=basketball&league=nba`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const item = (data.items || []).find(it => nameKey(it.displayName || it.name) === nameKey(playerName));
      if (!item || !item.id) return null;
      athleteId = item.id;
    }

    const logUrl = `https://${espnSite}/apis/common/v3/sports/basketball/nba/athletes/${athleteId}/gamelog`;
    const lRes = await fetch(logUrl);
    if (!lRes.ok) return null;
    const lData = await lRes.json();

    const labels = lData.labels || [];
    const idxPts = labels.indexOf("PTS");
    const idxReb = labels.indexOf("REB");
    const idxAst = labels.indexOf("AST");
    const idx3pt = labels.indexOf("3PT");
    const idxStl = labels.indexOf("STL");
    const idxBlk = labels.indexOf("BLK");
    const idxMin = labels.indexOf("MIN");

    const allEvents = [];
    const eventsMeta = lData.events || {};

    (lData.seasonTypes || []).forEach(st => {
      if (st.displayName && !st.displayName.includes("Regular")) return;
      (st.categories || []).forEach(cat => {
        (cat.events || []).forEach(ev => {
          const stats = ev.stats || [];
          const meta = eventsMeta[ev.eventId] || {};
          const raw3 = idx3pt >= 0 ? String(stats[idx3pt] || "0-0") : "0-0";
          const tpm = Number(raw3.split("-")[0] || 0);

          allEvents.push({
            date: meta.gameDate ? meta.gameDate.slice(0, 10) : "",
            et: meta.gameDate ? new Date(meta.gameDate).toLocaleDateString("en-CA", { timeZone: "America/New_York" }) : "",
            atVs: meta.atVs || "vs",
            opp: meta.opponent ? meta.opponent.abbreviation : "",
            res: meta.gameResult || "",
            MIN: idxMin >= 0 ? Number(stats[idxMin] || 0) : 20,
            PTS: Number(stats[idxPts] || 0),
            REB: Number(stats[idxReb] || 0),
            AST: Number(stats[idxAst] || 0),
            TPM: tpm,
            STL: Number(stats[idxStl] || 0),
            BLK: Number(stats[idxBlk] || 0)
          });
        });
      });
    });

    // Kapag wala pang laro ngayong season, log ng nakaraang season ang ibinibigay ng ESPN: itapon iyon
    const now = new Date();
    const seasonStart = `${now.getUTCMonth() >= 8 ? now.getUTCFullYear() : now.getUTCFullYear() - 1}-09-01`;
    const current = allEvents.filter(e => !e.date || e.date >= seasonStart);
    allEvents.length = 0;
    allEvents.push(...current);

    if (allEvents.length === 0) return null;
    allEvents.reverse();

    const parsed = {
      MIN: allEvents.map(e => e.MIN),
      PTS: allEvents.map(e => e.PTS),
      REB: allEvents.map(e => e.REB),
      AST: allEvents.map(e => e.AST),
      TPM: allEvents.map(e => e.TPM),
      STL: allEvents.map(e => e.STL),
      BLK: allEvents.map(e => e.BLK),
      results: allEvents.map(e => e.res),
      dates: allEvents.map(e => e.et),
      labels: allEvents.map(e => `${e.date} ${e.atVs} ${e.opp} (${e.res})`),
      fetchedAt: Date.now()
    };

    seasonLogsCache[cacheKey] = parsed;
    seasonLogsCache[playerName] = parsed;
    return parsed;
  } catch (e) {
    return null;
  }
}

function priorGamesOnly(logs, cutoff) {
  const keep = (logs.labels || []).map((l, i) => i).filter(i => {
    const d = String(logs.labels[i]).slice(0, 10);
    return d && d < cutoff;
  });
  const out = {};
  Object.keys(logs).forEach(k => { out[k] = Array.isArray(logs[k]) ? keep.map(i => logs[k][i]) : logs[k]; });
  return out;
}

function bookKey(gameId, name, stat) { return `${gameId}|${nameKey(name)}|${stat}`; }
function getBookLine(key) { return bookLines[key] ?? autoLines[key]; }

const oddsFetchedAt = {};
let oddsMeta = {};
const ODDS_MARKETS = {
  player_points: "PTS", player_rebounds: "REB", player_assists: "AST", player_threes: "TPM",
  player_points_rebounds_assists: "PRA", player_points_rebounds: "PR", player_points_assists: "PA", player_rebounds_assists: "RA",
  player_points_alternate: "PTS", player_rebounds_alternate: "REB", player_assists_alternate: "AST", player_threes_alternate: "TPM"
};

// Credits ng The Odds API, ayon sa pinakahuling kuha
const CREDIT_RESERVE = 50;
function creditsLeft() {
  const last = Object.values(oddsMeta).filter(m => m && m.remaining >= 0)
    .sort((a, b) => Date.parse(b.fetched) - Date.parse(a.fetched))[0];
  return last ? last.remaining : null;
}

async function fetchInjuries(forceRefresh = false) {
  try {
    const url = forceRefresh ? "/api/injuries?refresh=1" : "/api/injuries";
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    const map = {};

    (data.injuries || []).forEach(teamBlock => {
      (teamBlock.injuries || []).forEach(inj => {
        const ath = inj.athlete || {};
        const fullName = ath.displayName || ath.fullName;
        if (!fullName) return;

        const cleanKey = nameKey(fullName);
        const rawStatus = (inj.status || "").toUpperCase();
        let shortStatus = rawStatus;
        if (rawStatus.includes("OUT")) shortStatus = "OUT";
        else if (rawStatus.includes("QUESTIONABLE") || rawStatus.includes("DAY-TO-DAY")) shortStatus = "GTD";
        else if (rawStatus.includes("DOUBTFUL")) shortStatus = "DOUBTFUL";
        else if (rawStatus.includes("PROBABLE")) shortStatus = "PROB";

        map[cleanKey] = {
          status: shortStatus,
          detail: inj.shortComment || inj.longComment || rawStatus
        };
      });
    });

    injuryMap = map;
    injuriesLoaded = true;
  } catch (e) {
    console.error("Injury fetch error:", e);
  }
}

async function loadPicks() {
  try {
    const url = window.PICKS_URL || "picks.json";
    const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`, { cache: "no-store" });
    if (res.ok) {
      modelPicks = (await res.json()).games || {};
      Object.entries(modelPicks).forEach(([id, list]) => { myLocks[id] = list.some(x => x.locked); });
    }
  } catch (e) {}
}

let schedule = null, scheduleAt = 0;
async function loadSlate() {
  try {
    if (!schedule || Date.now() - scheduleAt > 3600000) {
      const r = await fetch("/api/schedule");
      if (r.ok) { schedule = await r.json(); scheduleAt = Date.now(); }
    }
    const sb = await fetch("/api/scoreboard");
    const live = sb.ok ? (await sb.json()).scoreboard?.games || [] : [];
    const liveMap = Object.fromEntries(live.map(g => [g.gameId, g]));
    const near = (schedule?.leagueSchedule?.gameDates || []).flatMap(d => d.games || []).filter(g => {
      const diff = Date.parse(g.gameDateTimeUTC) - Date.now();
      return diff < 48 * 3600000 && (diff > -36 * 3600000 || (modelPicks[g.gameId] && diff > -7 * 86400000));
    }).map(g => ({ ...g, ...liveMap[g.gameId] }));
    window.allSlateCache = near.length ? near : live;
  } catch (e) {}
}

async function startViewer() {
  await Promise.all([loadPicks(), loadSlate()]);
  const slate = window.allSlateCache || [];
  const withPicks = slate.filter(g => (modelPicks[g.gameId] || []).length);
  const first = withPicks.find(g => g.gameStatus === 2) || withPicks.find(g => g.gameStatus === 1)
    || slate.find(g => g.gameStatus === 2) || withPicks[0] || slate[0];
  if (!first) { document.getElementById("boot").textContent = "Walang makuhang laro. Sinusubukan ulit..."; return setTimeout(startViewer, 10000); }
  selectedGameId = first.gameId;
  document.getElementById("boot").remove();
  document.getElementById("feedBtn").onclick();
  fetchInjuries();
  setInterval(loadSlate, 15000);
  setInterval(loadPicks, 60000);
  setInterval(fetchInjuries, 300000);
}
startViewer();
