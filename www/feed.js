// Live play-by-play feed + Team Boxscore + Mythical 5 (Real App Style)
(function () {
  const nbaCdn = ["cdn", "nba", "com"].join(".");
  const espnCdn = ["a", "espncdn", "com"].join(".");
  const slugMap = { NOP: "no", UTA: "utah", GSW: "gs", NYK: "ny", SAS: "sa", WAS: "wsh" };
  const teamLogo = abbr => {
    if (!abbr) return "";
    const slug = slugMap[abbr] || abbr.toLowerCase();
    return `https://${espnCdn}/i/teamlogos/nba/500/${slug}.png`;
  };
  const teamName = abbr => {
    const names = {
      ATL: "Hawks", BOS: "Celtics", BKN: "Nets", CHA: "Hornets", CHI: "Bulls",
      CLE: "Cavaliers", DAL: "Mavericks", DEN: "Nuggets", DET: "Pistons", GSW: "Warriors",
      HOU: "Rockets", IND: "Pacers", LAC: "Clippers", LAL: "Lakers", MEM: "Grizzlies",
      MIA: "Heat", MIL: "Bucks", MIN: "Timberwolves", NOP: "Pelicans", NYK: "Knicks",
      OKC: "Thunder", ORL: "Magic", PHI: "76ers", PHX: "Suns", POR: "Trail Blazers",
      SAC: "Kings", SAS: "Spurs", TOR: "Raptors", UTA: "Jazz", WAS: "Wizards"
    };
    return names[abbr] || abbr || "";
  };

  let openGame = null, timer = null, busy = false;
  let filter = "ALL", activeTab = "FEED", actions = [], boxGame = null;
  let quarter = 0, onlyPicks = false; // 0 = lahat ng quarter

  const css = document.createElement("style");
  css.textContent = `
  #feedBtn{position:fixed;right:20px;bottom:20px;z-index:9000;background:#10b981;color:#022c22;border:0;border-radius:999px;padding:12px 18px;font-weight:900;cursor:pointer;box-shadow:0 8px 20px rgba(0,0,0,.55)}
  #feedBox{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.86);backdrop-filter:blur(6px);display:none;justify-content:center;align-items:center;padding:14px}
  #feedCard{width:74vw;min-width:min(94vw,420px);max-width:1160px;height:92vh;background:#000000;border:1px solid #27272a;border-radius:20px;display:flex;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#fff;box-shadow:0 24px 60px rgba(0,0,0,.9)}

  /* Top Mini Scoreboard (Drag only, no scrollbar) */
  .rf-top{display:flex;align-items:center;gap:12px;padding:14px 18px 8px;background:#000;flex-shrink:0}
  .rf-back{width:38px;height:38px;border-radius:50%;background:#18181b;border:1px solid #27272a;color:#fff;font-size:20px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
  .rf-back:hover{background:#27272a}
  .rf-slate{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;flex:1;cursor:grab;user-select:none;}
  .rf-slate.dragging{cursor:grabbing}
  .rf-mini{display:flex;flex-direction:column;align-items:center;padding:6px 14px 8px;border-radius:10px;cursor:pointer;flex-shrink:0;border:1px solid #18181b;border-bottom:2.5px solid transparent;background:#09090b;transition:background .15s}
  .rf-mini:hover{background:#141418}
  .rf-mini.active{border-color:#27272a;border-bottom-color:#f5c518;background:#111114}
  .rf-mini-st{font-size:10px;color:#9ca3af;font-weight:700;margin-bottom:2px;white-space:nowrap}
  .rf-mini-sc{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:800;color:#d4d4d8;white-space:nowrap}
  .rf-mini-sc img{width:17px;height:17px;object-fit:contain}
  .rf-mini-sc .win{color:#fff}

  /* Big Score Header */
  .rf-hero{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:14px 28px 18px;background:#000;gap:16px;flex-shrink:0}
  .rf-side{display:flex;align-items:center;gap:14px}
  .rf-side.home{justify-content:flex-end;text-align:right}
  .rf-hlogo{width:54px;height:54px;object-fit:contain;flex-shrink:0}
  .rf-hscore{font-size:42px;font-weight:800;line-height:1;letter-spacing:-1px;color:#a1a1aa}
  .rf-hscore.lead{color:#fff}
  .rf-hname{font-size:13px;color:#71717a;font-weight:600;margin-top:4px}
  .rf-center{text-align:center;min-width:120px}
  .rf-status{font-size:16px;font-weight:800;color:#f4f4f5}
  .rf-status.live{color:#ff453a}
  .rf-date{font-size:12px;color:#9ca3af;margin-top:3px}

  /* Tabs (4 columns: Feed, Mythical 5, Away, Home) */
  .rf-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid #1f1f23;background:#000;flex-shrink:0}
  .rf-tab{background:transparent;border:0;border-bottom:3px solid transparent;color:#d4d4d8;font-size:14px;font-weight:700;padding:13px 8px;cursor:pointer;transition:color .15s}
  .rf-tab:hover{color:#fff}
  .rf-tab.active{color:#f5c518;border-bottom-color:#f5c518}

  /* Player Filter Bar */
  .rf-filterbar{padding:10px 20px;background:#09090b;border-bottom:1px solid #1a1a1e;display:flex;align-items:center;gap:8px;flex-shrink:0}
  .rf-filterbar select{flex:1;background:#141417;color:#e4e4e7;border:1px solid #27272a;border-radius:10px;padding:9px 14px;font-size:13px;font-weight:600;outline:none}

  /* Feed List (Hidden Scrollbar) */
  #feedList{overflow-y:auto;flex:1;background:#000;scrollbar-width:none;-ms-overflow-style:none}
  #feedList::-webkit-scrollbar{display:none}

  /* Period Divider */
  .rf-divider{text-align:center;font-size:13px;font-weight:800;color:#e4e4e7;padding:14px 16px;border-bottom:1px solid #1a1a1e;background:#050507}

  /* Play Row */
  .rf-row{display:flex;gap:16px;padding:16px 24px;border-bottom:1px solid #18181b;align-items:flex-start}
  .rf-row.made{background:rgba(245,197,24,.04)}
  .rf-ava-wrap{position:relative;width:54px;height:54px;flex-shrink:0;margin-top:3px}
  .rf-img{width:54px;height:54px;border-radius:50%;background:#18181b;object-fit:cover;border:1px solid #27272a}
  .rf-tbadge{position:absolute;right:-3px;bottom:-2px;width:21px;height:21px;border-radius:50%;background:#09090b;border:1px solid #27272a;padding:1px;object-fit:contain}
  .rf-ebadge{position:absolute;left:-4px;bottom:-2px;font-size:15px;line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.9))}

  .rf-body{flex:1;min-width:0}
  .rf-meta{display:flex;align-items:center;gap:6px;font-size:12px;color:#9ca3af;font-weight:600;margin-bottom:3px}
  .rf-meta img{width:15px;height:15px;object-fit:contain}
  .rf-clock{color:#d4d4d8;font-weight:700}
  .rf-clock.clutch{color:#ff453a}
  .rf-title{font-size:19px;font-weight:800;color:#f4f4f5;line-height:1.25;letter-spacing:-.2px}
  .rf-sub{font-size:14px;color:#a1a1aa;margin-top:4px;font-weight:500}
  .rf-streak{font-size:12px;color:#d4d4d8;margin-top:6px;display:flex;align-items:center;gap:5px;font-weight:600}
  .rf-row.onfire{background:linear-gradient(90deg,rgba(255,94,0,.22),rgba(255,160,0,.06) 45%,transparent 75%)}
  .rf-row.onfire .rf-ava-wrap{isolation:isolate}
  .rf-row.onfire .rf-img{position:relative;border:2px solid #ffb000;animation:rfGlow .7s ease-in-out var(--t) infinite alternate}
  .rf-row.onfire .rf-tbadge,.rf-row.onfire .rf-ebadge{z-index:2}
  .rf-fire{position:absolute;inset:0;z-index:-1;pointer-events:none}
  .rf-fire i{position:absolute;bottom:45%;width:20px;height:30px;border-radius:50% 0 50% 50%;background:radial-gradient(circle at 50% 75%,#fff3a0,#ffb000 35%,#ff4d00 70%,transparent);filter:blur(1px);transform-origin:50% 100%;animation:rfFlame .8s ease-in var(--d) infinite}
  @keyframes rfFlame{0%{transform:translateY(8px) rotate(-45deg) scale(.7);opacity:.6}40%{opacity:1}100%{transform:translateY(-22px) rotate(-45deg) scale(.15);opacity:0}}
  @keyframes rfGlow{from{box-shadow:0 0 6px 1px #ff6a00}to{box-shadow:0 0 18px 5px #ff3d00}}
  @media (prefers-reduced-motion:reduce){.rf-row.onfire .rf-img,.rf-fire i{animation:none}}
  .rf-empty{padding:36px 16px;text-align:center;color:#71717a;font-size:14px}

  /* ===== TEAM BOXSCORE (Pure Drag, Zero Scrollbar) ===== */
  .rf-bx-row{display:flex;align-items:center;padding:16px 24px;border-bottom:1px solid #18181b;gap:16px;background:#000}
  .rf-bx-row.oncourt{background:rgba(16,185,129,.13);box-shadow:inset 5px 0 0 #10b981}
  .rf-bx-row.oncourt .rf-bx-ava img{border:3px solid #10b981}
  .rf-bx-row.bench .rf-bx-ava,.rf-bx-row.bench .rf-bx-right{opacity:.5}
  .rf-bx-row.hurt{background:rgba(239,68,68,.16);box-shadow:inset 5px 0 0 #ef4444}
  .rf-bx-row.hurt .rf-bx-ava img{border:3px solid #ef4444}
  .rf-bx-row.hurt .rf-bx-ava,.rf-bx-row.hurt .rf-bx-right{opacity:1}
  .rf-bx-inj{background:#dc2626;color:#fff;border-radius:6px;padding:2px 7px;font-size:10px;font-weight:900}
  .rf-bx-ava{cursor:pointer}
  .rf-bx-sec{position:sticky;top:0;z-index:3;display:flex;justify-content:space-between;padding:9px 24px;font-size:12px;font-weight:900;letter-spacing:.8px;background:#18181b;color:#a1a1aa;border-bottom:1px solid #27272a}
  .rf-bx-sec.on{background:#064e3b;color:#6ee7b7}
  .rf-bx-ava{position:relative;width:58px;height:58px;flex-shrink:0}
  .rf-bx-ava img{width:58px;height:58px;border-radius:50%;background:#0f172a;object-fit:cover;border:1px solid #27272a}
  .rf-bx-right{flex:1;min-width:0}
  .rf-bx-head{display:flex;align-items:center;gap:7px;font-size:15px;color:#a1a1aa;font-weight:600;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rf-bx-name{color:#f4f4f5;font-weight:700}
  .rf-bx-s{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#27272a;color:#d4d4d8;font-size:10px;font-weight:800}
  .rf-bx-scroll{display:flex;gap:22px;overflow-x:auto;scrollbar-width:none;cursor:grab;user-select:none}
  .rf-bx-scroll.dragging{cursor:grabbing}
  .rf-bx-stat{display:flex;flex-direction:column;min-width:34px;flex-shrink:0}
  .rf-bx-val{font-size:19px;font-weight:700;color:#f4f4f5;line-height:1.15}
  .rf-bx-val.pos{color:#22c55e}
  .rf-bx-val.neg{color:#ef4444}
  .rf-bx-lbl{font-size:10px;color:#71717a;font-weight:600;margin-top:2px;letter-spacing:.3px}

  /* ===== MYTHICAL 5 ===== */
  .rf-m5-wrap{padding:18px 22px;display:flex;flex-direction:column;gap:14px}
  .rf-m5-card{display:flex;align-items:center;gap:16px;padding:16px 20px;border-radius:16px;background:#09090c;border:1px solid #222229}
  .rf-m5-card.platinum{border-color:#7dd3fc;background:linear-gradient(135deg,rgba(125,211,252,.11),rgba(15,23,42,.55))}
  .rf-m5-card.gold{border-color:#f5c518;background:linear-gradient(135deg,rgba(245,197,24,.11),rgba(24,24,27,.6))}
  .rf-m5-card.silver{border-color:#cbd5e1;background:linear-gradient(135deg,rgba(203,213,225,.09),rgba(24,24,27,.55))}
  .rf-m5-card.bronze{border-color:#d97706;background:linear-gradient(135deg,rgba(217,119,6,.09),rgba(24,24,27,.55))}
  .rf-m5-tier{min-width:96px;text-align:center;flex-shrink:0}
  .rf-m5-badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:900;letter-spacing:.5px;text-transform:uppercase}
  .platinum .rf-m5-badge{background:#e0f2fe;color:#0369a1}
  .gold .rf-m5-badge{background:#fef3c7;color:#92400e}
  .silver .rf-m5-badge{background:#e2e8f0;color:#1e293b}
  .bronze .rf-m5-badge{background:#ffedd5;color:#9a3412}
  .rf-m5-idx{font-size:22px;font-weight:900;margin-top:6px;color:#fff}
  .rf-m5-subidx{font-size:10px;color:#a1a1aa;font-weight:700;text-transform:uppercase}
  .rf-m5-ava{position:relative;width:62px;height:62px;flex-shrink:0}
  .rf-m5-ava img.face{width:62px;height:62px;border-radius:50%;object-fit:cover;background:#111827;border:1px solid #3f3f46}
  .rf-m5-ava img.team{position:absolute;right:-3px;bottom:-2px;width:24px;height:24px;border-radius:50%;background:#09090b;border:1px solid #27272a;padding:2px;object-fit:contain}
  .rf-m5-info{flex:1;min-width:0}
  .rf-m5-name{font-size:18px;font-weight:800;color:#fff;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .rf-m5-meta{font-size:12px;color:#a1a1aa;margin-top:3px;font-weight:600}
  .rf-m5-stats{display:flex;flex-wrap:wrap;gap:14px;margin-top:10px}
  .rf-m5-pill{background:#121216;border:1px solid #26262e;border-radius:8px;padding:5px 10px;font-size:12px;color:#e4e4e7;font-weight:700}
  .rf-m5-pill span{color:#9ca3af;font-weight:600;margin-right:4px}
  .rf-filterbar{flex-wrap:wrap}
  .rf-filterbar select{min-width:160px}
  .rf-chip{background:#141417;color:#a1a1aa;border:1px solid #27272a;border-radius:8px;padding:8px 11px;font-size:12px;font-weight:800;cursor:pointer}
  .rf-chip.on{background:#f5c518;border-color:#f5c518;color:#111}
  #feedQuarters{display:flex;gap:6px;flex-wrap:wrap}
  #feedScores{flex-shrink:0;display:flex;justify-content:center;background:#000}
  #feedScores table{border-collapse:collapse;font-size:12px;text-align:center;margin-bottom:8px}
  #feedScores th{color:#71717a;font-weight:700;padding:2px 12px}
  #feedScores td{color:#e4e4e7;font-weight:800;padding:2px 12px;border-top:1px solid #1f1f23}
  #feedPicks{flex-shrink:0;max-height:22vh;overflow-y:auto;background:#09090b;border-top:1px solid #1f1f23;scrollbar-width:thin;scrollbar-color:#3f3f46 transparent}
  .rf-picks-title{font-size:11px;font-weight:900;color:#a1a1aa;padding:8px 20px 2px}
  .rf-picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:8px;padding:6px 20px 10px}
  .rf-pick{background:#121216;border:1px solid #27272a;border-radius:10px;padding:7px 10px;font-size:12px;font-weight:800}
  .rf-pick div{display:flex;justify-content:space-between;gap:8px}
  .rf-pick small{display:block;color:#a1a1aa;font-weight:700}
  .rf-bar{height:6px;border-radius:9px;background:#27272a;margin-top:6px;overflow:hidden}
  .rf-bar i{display:block;height:100%;background:#38bdf8}
  .rf-pick.hit{border-color:#10b981}.rf-pick.hit .rf-bar i{background:#10b981}
  .rf-pick.miss{border-color:#ef4444}.rf-pick.miss .rf-bar i{background:#ef4444}
  .rf-pre{padding:28px 16px 10px;text-align:center}
  .rf-pre b{display:block;font-size:34px;color:#f5c518;margin:6px 0}
  .rf-pre span{color:#a1a1aa;font-size:13px;font-weight:700}
  .rf-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:10px;padding:6px 20px 20px}
  .rf-card,.rf-pl{display:flex;gap:12px;align-items:center;background:#121216;border:1px solid #27272a;border-radius:12px;padding:10px 12px}
  .rf-face{width:56px;height:56px;border-radius:50%;background:#1c1c21;object-fit:cover;flex-shrink:0}
  .rf-info{flex:1;min-width:0;font-size:12px;color:#a1a1aa;font-weight:700;line-height:1.6}
  .rf-info b{color:#fff;font-size:14px;margin-right:6px}
  .rf-info em{font-style:normal;color:#e4e4e7}
  .rf-up{color:#10b981}.rf-down{color:#ef4444}
  .rf-dots i{display:inline-block;min-width:24px;margin-right:4px;border-radius:5px;text-align:center;font-style:normal;font-size:11px;background:#3f1d1d;color:#fca5a5}
  .rf-dots i.ok{background:#064e3b;color:#6ee7b7}
  .rf-inj-box{margin:10px 20px 0;padding:8px 12px;border:1px solid #7f1d1d;background:#1c0f0f;border-radius:10px;font-size:12px;font-weight:700;color:#fecaca;line-height:1.7}
  .rf-inj-box.ok{border-color:#27272a;background:#121216;color:#a1a1aa}
  .rf-pls{display:flex;flex-direction:column;gap:8px;padding:10px 20px 20px}
  .rf-pl.out{opacity:.5}
  .rf-tag{display:inline-block;font-size:10px;font-weight:900;border-radius:5px;padding:0 6px;margin-right:4px;background:#7f1d1d;color:#fecaca}
  .rf-tag.gtd{background:#713f12;color:#fde68a}.rf-tag.pick{background:#064e3b;color:#6ee7b7}
  #feedPicks .rf-picks-title{cursor:pointer;padding-bottom:8px}
#feedPicks .rf-fold::after{content:"▾ hide"}
#feedPicks .shut .rf-fold::after{content:"▸ ipakita"}
#feedPicks .shut .rf-picks{display:none}
  .rf-slate::-webkit-scrollbar,.rf-bx-scroll::-webkit-scrollbar{display:none}
  @media (max-width:700px){
    #feedBox{padding:0}
    #feedCard{width:100vw;min-width:0;height:100vh;height:100dvh;border:0;border-radius:0}
    .rf-hero{padding:10px 12px;gap:8px}.rf-hlogo{width:38px;height:38px}.rf-hscore{font-size:30px}
    .rf-side{gap:8px}.rf-center{min-width:80px}
    .rf-row,.rf-bx-row{padding:12px;gap:12px}.rf-title{font-size:16px}
    #feedPicks{max-height:38vh}
    .rf-picks{grid-template-columns:1fr 1fr;gap:6px;padding:4px 10px 8px}
    .rf-pick{font-size:11px;padding:6px 8px;min-width:0}
    .rf-pick div{flex-wrap:wrap;gap:2px}
  }
  #feedBetBar{flex-shrink:0;padding:8px 14px 4px;background:#09090b;border-top:1px solid #1f1f23}
  #feedAddBet{width:100%;background:#10b981;color:#022c22;border:0;border-radius:10px;padding:9px;font-weight:900;font-size:13px;cursor:pointer}
  .rf-del{background:none;border:0;color:#a1a1aa;font-size:13px;cursor:pointer;padding:0 0 0 8px}
  #betModal{position:fixed;inset:0;z-index:11000;background:rgba(0,0,0,.75);display:none;align-items:flex-end;justify-content:center}
  #betForm{width:100%;max-width:480px;background:#121216;border:1px solid #27272a;border-radius:16px 16px 0 0;padding:16px;display:flex;flex-direction:column;gap:10px;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
  #betForm select,#betForm input{width:100%;background:#18181b;color:#fff;border:1px solid #3f3f46;border-radius:10px;padding:11px;font-size:15px}
  #betForm .row{display:flex;gap:8px}
  #betForm button{flex:1;border:0;border-radius:10px;padding:12px;font-weight:900;font-size:14px;cursor:pointer;background:#27272a;color:#fff}
  #betForm button[type=submit]{background:#10b981;color:#022c22}
  #betMsg{font-size:12px;color:#f87171}
  `;
  css.textContent += `
  .rf-group{padding:14px 16px;border-bottom:1px solid #27272a}.rf-group h3{font-size:17px;margin-bottom:10px;color:#fff}
  .rf-boxes{border:1px solid #a1841a;border-radius:12px;overflow:hidden}
  .rf-box{padding:10px;text-align:center;font-size:15px;border-bottom:1px solid #a1841a;cursor:pointer}.rf-box:last-child{border:0}
  .rf-box>b{display:block;color:#f5c518;margin:3px 0 6px}
  .rf-table{overflow-x:auto}.rf-table table{border-collapse:collapse;font-size:15px;font-weight:700;white-space:nowrap}
  .rf-table th{font-size:11px;color:#a1a1aa;padding:10px 9px}.rf-table td{padding:8px 9px;text-align:center}
  .rf-table tr{cursor:pointer}.rf-table .rf-who{position:sticky;left:0;background:#000;display:flex;align-items:center;gap:8px;text-align:left;font-size:13px}
  .rf-who .rf-face{width:38px;height:38px}.rf-who small{display:block;color:#71717a}
  `;
  css.textContent += `
  #qBox{position:fixed;inset:0;z-index:10450;background:#000;color:#fff;overflow-y:auto;padding:calc(12px + env(safe-area-inset-top)) 14px calc(20px + env(safe-area-inset-bottom))}
  #qBox button{background:#27272a;color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:800;margin-top:14px}
  .q-head{display:flex;align-items:center;gap:12px;margin-top:12px}.q-head img{width:84px}.q-head b{display:block;font-size:20px}
  #qBox h3{font-size:14px;color:#a1a1aa;margin:18px 0 8px}
  .q-bars{display:flex;align-items:flex-end;gap:8px;text-align:center;font-size:11px}
  .q-bars div{flex:1}.q-bars i{display:block;background:#eab308;border-radius:6px 6px 0 0;min-height:2px}.q-bars em{font-style:normal;font-weight:800}
  #qBox table{width:100%;margin-top:14px;border-collapse:collapse;font-size:13px;text-align:center}#qBox td,#qBox th{padding:7px 2px;border-bottom:1px solid #27272a}
  .q-ast{display:flex;justify-content:space-between;padding:7px 0}.q-ast b{color:#f5c518}.q-ast small{color:#71717a}
  `;
  css.textContent += `
  .rf-picks{grid-template-columns:1fr!important;padding:6px 12px 10px!important}
  .rf-pick{border-radius:14px!important;padding:10px 12px!important;font-size:14px!important}
  .rf-pick>div:first-child{align-items:center}.rf-pick>div:first-child span{display:flex;align-items:center;gap:8px}
  .pk-face{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#27272a}
  #betForm{max-height:90vh;overflow-y:auto}
  #betForm label{font-size:11px;color:#a1a1aa;font-weight:800;text-transform:uppercase}
  .bet-chips{display:flex;flex-wrap:wrap;gap:6px}#betPlayerChips{max-height:120px;overflow-y:auto}
  #betForm .bet-chips button{flex:none;width:auto;background:#18181b;color:#d4d4d8;border:1px solid #3f3f46;border-radius:999px;padding:8px 13px;font-size:13px;font-weight:700}
  #betForm .bet-chips button.on{background:#f5c518;border-color:#f5c518;color:#000}
  #betMinus,#betPlus{flex:none!important;width:52px!important;background:#27272a!important;color:#fff!important;font-size:22px}
  #betLine{text-align:center;min-width:0;flex:1}
  #betForm .row{flex-wrap:wrap}#betForm .row label,#betSideChips{width:100%}
  `;
  css.textContent += `
  #feedCard.compact #feedScores{display:none}
  html body #feedPicks{flex:1;min-height:0;max-height:none}
  `;
  css.textContent += `
  #qBox{padding-top:env(safe-area-inset-top)!important}
  .q-strip{display:flex;gap:10px;overflow-x:auto;align-items:center;padding:8px 0;scrollbar-width:none}
  #qBox .q-strip button{margin:0;border-radius:50%;width:40px;height:40px;flex:none;padding:0;font-size:20px}
  .q-strip span{flex:none;text-align:center;border-bottom:3px solid transparent}.q-strip span.on{border-color:#f5c518}
  .q-strip img,.q-row img{width:44px;height:44px;border-radius:50%;object-fit:cover;background:#3f1d2b}
  .q-strip small{display:block;font-size:10px}
  .q-head img{width:76px;height:76px;border-radius:50%;object-fit:cover;background:#3f1d2b}
  .q-head p{font-size:15px;color:#a1a1aa}.q-head p b{display:inline;font-size:32px;color:#fff;margin-left:8px}
  .q-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:12px 4px;margin-top:16px}
  .q-grid b{display:block;font-size:17px}.q-grid small{font-size:10px;color:#71717a}
  #qBox .q-tabs button{background:none;color:#fff;padding:6px 10px;font-size:16px}#qBox .q-tabs button.on{color:#f5c518}
  .q-row{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:14px}.q-row span{flex:1}.q-row b{color:#f5c518}.q-row small{color:#71717a}
  .q-act{display:flex;flex-wrap:wrap;gap:8px}
  .rf-game{padding:12px}.rf-game table{width:100%;border-collapse:collapse;text-align:center;margin-bottom:22px;font-size:16px}
  .rf-game td,.rf-game th{padding:11px 4px;border-bottom:1px solid #27272a}.rf-game th{color:#a1a1aa;font-size:12px}
  .pl-logo{position:absolute!important;right:8px;top:8px;width:110px!important;height:110px!important;opacity:.18;background:none!important}
  .pl-hero{position:relative;overflow:hidden}
  .pl-side button{flex:1}.pl-dvp{color:#f59e0b;font-size:12px;font-weight:800;margin:6px 0}
  .pl-h2h{border:1px solid #27272a;border-radius:12px;padding:10px;background:#0a0a0a;margin:8px 0}
  .pl-h2h i{display:inline-block;font-style:normal;background:#7f1d1d;border-radius:6px;padding:4px 9px;margin:6px 4px 0 0;font-weight:900}.pl-h2h i.ok{background:#065f46}
  `;
  css.textContent += `
  #feedTabs{display:flex!important;flex-wrap:nowrap!important}
  html body #feedTabs .rf-tab{flex:1 1 0!important;min-width:0!important;padding-left:0!important;padding-right:0!important;font-size:13px!important;white-space:nowrap}
  #plCard .pl-hero{flex-shrink:0;min-height:120px}
  .rf-game h3{font-size:14px;margin:20px 0 6px;color:#fff}.rf-game small{color:#71717a;font-size:11px}
  .g-q{display:flex;text-align:center;font-size:11px;padding-top:14px}.g-q>div{flex:1}
  .g-q span{display:flex;align-items:flex-end;justify-content:center;gap:4px;height:100px}
  .g-q i{width:22px;background:#f5c518;border-radius:5px 5px 0 0;position:relative}.g-q i.h{background:#3b82f6}
  .g-q i b{position:absolute;top:-14px;left:0;right:0;font-style:normal;color:#fff}
  .g-s{margin:10px 0}.g-s p{display:flex;justify-content:space-between;font-size:14px}.g-s p span{font-size:11px;color:#a1a1aa}
  .g-s>div{display:flex;gap:3px;height:7px;margin-top:4px}.g-s i{background:#f5c518;border-radius:4px}.g-s i.h{background:#3b82f6}
  `;
  css.textContent += `
  #feedBetBar{display:flex;align-items:center;gap:8px}
  #pickSeg{display:flex;flex:1;background:#18181b;border-radius:10px;padding:3px}
  #pickSeg button{flex:1;background:none;border:0;border-radius:8px;color:#a1a1aa;font-weight:800;font-size:12px;padding:8px 4px}
  #pickSeg button.on{background:#f5c518;color:#000}
  .rf-boxes{border:0!important;overflow:visible!important}
  .rf-box{border:1px solid #27272a!important;border-left:3px solid #f5c518!important;border-radius:14px;margin-bottom:8px;background:linear-gradient(135deg,#1c1917,#0a0a0a)}
  .bx-who{display:flex;justify-content:center;align-items:center;gap:8px;font-weight:800}.bx-who .rf-face{width:42px;height:42px}
  `;
  css.textContent += `
  #plCard .pl-logo{width:150px!important;height:150px!important;right:-10px;top:-12px;opacity:.28}
  .pc{background:#0f0f12;border:1px solid #27272a;border-radius:18px;padding:14px;margin-bottom:12px}
  .pc-head{display:flex;align-items:center;gap:10px}.pc-head div{flex:1}.pc-head b{display:block;font-size:16px;color:#fff}.pc-head small{color:#a1a1aa;font-weight:700}
  .pc-face{position:relative;width:54px;height:54px;border-radius:50%;flex:none}.pc-face .rf-face{width:54px;height:54px;border-radius:50%;object-fit:cover;background:none}
  .pc-face>img:last-child{position:absolute;width:24px;height:24px;right:-6px;bottom:-4px}
  .pc-ring{width:52px;height:52px;border-radius:50%;flex:none;display:grid;place-items:center;background:conic-gradient(#10b981 calc(var(--p)*1%),#27272a 0)}
  .pc-ring em{width:40px;height:40px;border-radius:50%;background:#0f0f12;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:13px;color:#fff}
  .pc-line{display:flex;justify-content:space-between;align-items:center;color:#f5c518;font-size:22px;font-weight:900;margin:12px 0 10px}.pc-line span{background:#27272a;color:#fff;font-size:13px;border-radius:8px;padding:5px 10px}
  .pc-tiles{display:flex;gap:6px}.pc-tiles span{flex:1;background:#18181b;border-radius:10px;padding:7px;text-align:center}.pc-tiles small{display:block;font-size:10px;color:#a1a1aa;font-weight:800}.pc-tiles b{color:#fff;font-size:17px}
  .pc-chart{position:relative;display:flex;align-items:flex-end;gap:4px;height:70px;margin-top:20px}
  .pc-chart u{flex:1;position:relative;background:#ef4444;border-radius:3px 3px 0 0;text-decoration:none}.pc-chart u.ok{background:#10b981}
  .pc-chart s{position:absolute;top:-14px;left:0;right:0;text-align:center;text-decoration:none;font-size:10px;color:#d4d4d8}
  .pc-chart hr{position:absolute;left:0;right:0;margin:0;border:0;border-top:2px dashed #f5c518}
  .pc-note{display:block;color:#71717a;font-size:11px;margin-top:4px}
  .pc summary{color:#38bdf8;font-weight:900;margin-top:10px;padding:4px 0}.pc ul{padding-left:16px;font-size:13px;line-height:1.7;color:#d4d4d8}
  .pc-dvp{display:inline-block;margin-top:8px;border:1px solid #7f1d1d;background:#2a0f0f;color:#f87171;border-radius:8px;padding:4px 9px;font-size:12px;font-weight:800}
  `;
  document.head.appendChild(css);

  document.body.insertAdjacentHTML("beforeend", `
    <button id="feedBtn">📺 Live Feed</button>
    <div id="feedBox"><div id="feedCard">
      <div class="rf-top">
        <button id="feedClose" class="rf-back" title="Isara">‹</button>
        <div id="feedSlate" class="rf-slate"></div>
      </div>
      <div id="feedHero" class="rf-hero"></div>
      <div id="feedScores"></div>
      <div id="feedBetBar"><button id="feedAddBet">➕ Add bet</button></div>
      <div id="feedPicks"></div>
      <div id="feedTabs" class="rf-tabs"></div>
      <div id="feedFilterBar" class="rf-filterbar"><select id="feedPlayer"></select><button id="feedMine" class="rf-chip">⭐ Picks only</button><div id="feedQuarters"></div></div>
      <div id="feedList"></div>
    </div></div>
    <div id="betModal"><form id="betForm">
      <b>➕ Track your bet</b>
      <select id="betParlay"></select>
<input id="betParlayName" maxlength="30" placeholder="New parlay name" style="display:none">
<select id="betPlayer"></select>
      <select id="betStat">
        <option value="PTS">Points (PTS)</option><option value="REB">Rebounds (REB)</option><option value="AST">Assists (AST)</option>
        <option value="TPM">3-Pointers (3PM)</option><option value="PRA">PTS+REB+AST</option><option value="PR">PTS+REB</option>
        <option value="PA">PTS+AST</option><option value="RA">REB+AST</option><option value="STL">Steals</option><option value="BLK">Blocks</option>
      </select>
      <div class="row">
        <select id="betSide"><option value="OVER">OVER</option><option value="UNDER">UNDER</option></select>
        <input id="betLine" type="number" inputmode="decimal" step="0.5" min="0.5" placeholder="Line">
      </div>
      <div id="betMsg"></div>
      <div class="row"><button type="button" id="betCancel">Close</button><button type="submit">Track bet</button></div>
    </form></div>`);

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const clockRaw = c => {
    const m = /PT(\d+)M([\d.]+)S/.exec(c || "");
    if (!m) return { min: 0, sec: 0, text: "" };
    const min = Number(m[1]), sec = Number(m[2]);
    return { min, sec, text: min ? `${min}:${String(Math.floor(sec)).padStart(2, "0")}` : sec.toFixed(1) };
  };
  const parseMin = m => {
    const r = /PT(\d+)M/.exec(m || "");
    return r ? r[1] : "0";
  };
  const periodLbl = p => p <= 4 ? `Q${p}` : `OT${p - 4}`;
  const ord = p => p === 1 ? "1st" : p === 2 ? "2nd" : p === 3 ? "3rd" : p === 4 ? "4th" : `OT${p - 4}`;

  function attachDragScroll(el, speed = 1.6) {
    if (!el || el.dataset.dragBound) return;
    el.dataset.dragBound = "1";
    let down = false, startX = 0, scrollLeft = 0, moved = false;

    el.addEventListener("mousedown", e => {
      if (e.button !== 0) return;
      down = true; moved = false;
      el.classList.add("dragging");
      startX = e.pageX - el.offsetLeft;
      scrollLeft = el.scrollLeft;
    });
    ["mouseup", "mouseleave"].forEach(n => el.addEventListener(n, () => {
      down = false;
      el.classList.remove("dragging");
    }));
    el.addEventListener("mousemove", e => {
      if (!down) return;
      e.preventDefault();
      const x = e.pageX - el.offsetLeft;
      if (Math.abs(x - startX) > 4) moved = true;
      el.scrollLeft = scrollLeft - (x - startX) * speed;
    });
    el.addEventListener("click", e => {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; }
    }, true);
    el.addEventListener("wheel", e => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    }, { passive: false });
  }

  attachDragScroll($("feedSlate"), 1.6);

  // Career milestones: career total ng ESPN, bawas ang mga laro mula sa araw ng game na ito
  const career = {};
  const MILESTONES = [["PTS", 1000, "point"], ["REB", 500, "rebound"], ["AST", 500, "assist"], ["TPM", 500, "three"]];

  async function loadOneCareer(key, name, tricode, date) {
    career[key] = null; // para isang beses lang subukan
    try {
      const found = (await getRosterIds(tricode))[nameKey(name)];
      if (!found) return;
      const res = await fetch(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${found.id}/stats`);
      if (!res.ok) return;
      const cat = ((await res.json()).categories || []).find(c => /total/i.test(c.name) && (c.labels || []).includes("PTS"));
      const logs = await fetchEspnSeasonLog(name, found.id, true);
      if (!cat || !cat.totals || !logs) return;
      const prior = priorGamesOnly(logs, date);
      const sum = arr => (arr || []).reduce((m, n) => m + n, 0);
      const base = {};
      for (const [stat] of MILESTONES) {
        const i = cat.labels.indexOf(stat === "TPM" ? "3PT" : stat);
        const total = i < 0 ? NaN : parseInt(String(cat.totals[i]).replace(/,/g, ""), 10);
        const value = total - (sum(logs[stat]) - sum(prior[stat]));
        if (value >= 0) base[stat] = value;
      }
      career[key] = base;
    } catch (e) {}
  }

  function loadCareer() {
    const g = (window.allSlateCache || []).find(x => x.gameId === openGame);
    if (!g || !g.gameDateTimeUTC || !boxGame) return;
    const date = g.gameDateTimeUTC.slice(0, 10);
    [boxGame.awayTeam, boxGame.homeTeam].forEach(t => ((t && t.players) || []).forEach(p => {
      const key = `${openGame}|${p.personId}`;
      if (p.played === "1" && !(key in career)) loadOneCareer(key, p.name, t.teamTricode, date);
    }));
  }

  // "3,000th career point" kapag nalampasan ang marka dahil sa play na ito
  function milestone(details, personId, stat, now, added, who) {
    const base = career[`${openGame}|${personId}`];
    if (!base || base[stat] === undefined) return;
    const [, step, word] = MILESTONES.find(m => m[0] === stat);
    const after = base[stat] + now, mark = Math.floor(after / step) * step;
    if (mark > 0 && after - added < mark) details.push(`🏅 ${who ? who + ": " : ""}${mark.toLocaleString("en-US")}th career ${word}`);
  }

  function buildRows(list) {
    const stats = {};
    const streaks = {};
    const get = id => stats[id] || (stats[id] = { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, to: 0, pf: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0 });
    const getStr = id => streaks[id] || (streaks[id] = { miss3: 0, make3: 0, missFg: 0, makeFg: 0 });
    const rows = [];
    // Para sa mga detalye: scoring ng bawat team, huling FG/three, at ast na walang turnover
    const scores = [], lastFg = {}, lastTpm = {}, astRun = {};
    const elapsed = a => {
      const c = clockRaw(a.clock), len = a.period <= 4 ? 720 : 300;
      const before = a.period <= 4 ? (a.period - 1) * 720 : 2880 + (a.period - 5) * 300;
      return before + len - (c.min * 60 + c.sec);
    };
    const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    const teamRun = team => {
      let us = 0, them = 0, best = null;
      for (let i = scores.length - 1; i >= 0; i--) {
        const e = scores[i];
        if (e.team !== team) { them += e.pts; continue; }
        us += e.pts;
        if (us >= 8 && us - them >= 8 && us >= them * 3 && (!best || us - them > best.us - best.them)) best = { us, them };
      }
      return best ? `🏃 ${team} ${best.us}-${best.them} run` : "";
    };

    list.forEach((a, index) => {
      if (a.actionType === "period" && a.subType === "end") {
        rows.push({ isDivider: true, period: a.period, text: `End of ${ord(a.period)} • ${a.scoreAway ?? 0}-${a.scoreHome ?? 0}` });
        return;
      }
      // Mga pangyayaring walang player: time out at review
      if (a.actionType === "timeout" || a.actionType === "instantreplay") {
        const what = a.actionType === "timeout" ? `⏸️ Time out ${a.teamTricode || "(official)"}` : "📺 Instant replay review";
        rows.push({ isDivider: true, period: a.period, text: `${what} • ${periodLbl(a.period)} ${clockRaw(a.clock).text}` });
        return;
      }
      if (!a.personId) return;
      const s = get(a.personId);
      const st = getStr(a.personId);
      const made = a.shotResult === "Made";
      const dist = a.shotDistance ? `${Math.round(a.shotDistance)}' ` : "";
      let title = "", sub = "", sub2 = "", streak = "", emoji = "", isMade = false;
      const details = [];

      if (a.actionType === "2pt" || a.actionType === "3pt") {
        const three = a.actionType === "3pt";
        s.fga++; if (three) s.tpa++;
        if (made) {
          s.fgm++; if (three) s.tpm++;
          s.pts += three ? 3 : 2;
          isMade = true;
          st.makeFg++; st.missFg = 0;
          if (three) { st.make3++; st.miss3 = 0; }
          emoji = st.makeFg >= 3 || st.make3 >= 2 ? "🔥" : (three ? "🎯" : "🏀");
          if (three && st.make3 >= 2) streak = `🔥 ${st.make3}-straight made threes`;
          else if (st.makeFg >= 3) streak = `🔥 ${st.makeFg}-straight made shots`;
        } else {
          st.missFg++; st.makeFg = 0;
          if (three) { st.miss3++; st.make3 = 0; }
          emoji = "🧱";
          if (three && st.miss3 >= 2) streak = `🧊 ${st.miss3}-straight missed threes`;
          else if (st.missFg >= 3) streak = `🧊 ${st.missFg}-straight missed shots`;
        }
        const kind = three ? "three" : (a.subType || "shot").toLowerCase().replace("jump shot", "jumper");
        const move = String(a.descriptor || "").toLowerCase().replace("step back", "step-back").replace("pullup", "pull-up");
        const corner = three && /corner/i.test(a.area || "") ? "corner" : "";
        const and1 = made && list.slice(index + 1, index + 12).find(x => x.actionType === "freethrow" && x.personId === a.personId
          && x.period === a.period && x.clock === a.clock && x.subType === "1 of 1");
        const words = [move, corner, kind].filter(Boolean).join(" ");
        title = `${made ? "" : "Missed "}${dist}${words}${and1 ? " and-1" : ""}`.trim();
        sub = made
          ? `${a.playerNameI} • ${s.pts} pt${three ? `, ${s.tpm} three` : ""} • ${s.fgm}/${s.fga} FG`
          : `${a.playerNameI} • ${s.fgm}/${s.fga} FG${three ? ` • ${s.tpm}/${s.tpa} 3PT` : ""}`;
        if (made) {
          const team = a.teamTricode, now = elapsed(a);
          scores.push({ team, pts: three ? 3 : 2 });
          if (and1) details.push(and1.shotResult === "Made" ? "🟢 And-1 made" : "🔴 And-1 missed");
          if (streak) details.push(streak);
          if (a.assistPersonId) {
            const id = a.assistPersonId, h = get(id); h.ast++;
            astRun[id] = (astRun[id] || 0) + 1;
            sub2 = `${a.assistPlayerNameInitial || ""} • ${h.ast} ast`;
            if (astRun[id] >= 4) details.push(`🤝 ${astRun[id]}-straight ast with no turnover`);
          }
          const dry = now - (lastFg[team] || 0), dry3 = now - (lastTpm[team] || 0);
          if (dry >= 180) details.push(`⏰ First team FG in ${mmss(dry)}`);
          if (three && dry3 >= 360) details.push(`☄️ First team three in ${mmss(dry3)}`);
          lastFg[team] = now;
          if (three) lastTpm[team] = now;
          const run = teamRun(team);
          if (run) details.push(run);
          milestone(details, a.personId, "PTS", s.pts, three ? 3 : 2);
          if (three) milestone(details, a.personId, "TPM", s.tpm, 1);
          if (a.assistPersonId) milestone(details, a.assistPersonId, "AST", get(a.assistPersonId).ast, 1, a.assistPlayerNameInitial);
        } else if (streak) details.push(streak);
      } else if (a.actionType === "freethrow") {
        if (made) { s.pts++; isMade = true; emoji = "✓"; scores.push({ team: a.teamTricode, pts: 1 }); milestone(details, a.personId, "PTS", s.pts, 1); }
        else emoji = "🧱";
        const n = /(\d+) of (\d+)/.exec(a.subType || ""); // hal. "2 of 3"
        title = `${made ? "Made" : "Missed"} free throw${n ? ` ${n[1]}/${n[2]}` : ""}`;
        sub = `${a.playerNameI} • ${s.pts} PTS`;
      } else if (a.actionType === "rebound") {
        s.reb++; emoji = "💪"; milestone(details, a.personId, "REB", s.reb, 1);
        title = `${a.subType === "offensive" ? "Offensive" : "Defensive"} rebound`;
        sub = `${a.playerNameI} • ${s.reb} REB`;
      } else if (a.actionType === "steal") {
        s.stl++; isMade = true; emoji = "🔒";
        title = "Steal";
        sub = `${a.playerNameI} • ${s.stl} STL`;
      } else if (a.actionType === "block") {
        s.blk++; isMade = true; emoji = "✋";
        title = "Block";
        sub = `${a.playerNameI} • ${s.blk} BLK`;
      } else if (a.actionType === "turnover") {
        s.to++; astRun[a.personId] = 0; emoji = "⚠️";
        title = "Turnover";
        sub = `${a.playerNameI} • ${s.to} TO`;
      } else if (a.actionType === "foul") {
        s.pf++; emoji = "🟡";
        title = `${a.subType ? a.subType.charAt(0).toUpperCase() + a.subType.slice(1) : "Personal"} foul`;
        sub = `${a.playerNameI} • ${s.pf} PF`;
      } else if (a.actionType === "substitution") {
        emoji = a.subType === "in" ? "🔼" : "🔽";
        title = a.subType === "in" ? "Subbed in" : "Subbed out";
        sub = `${a.playerNameI} • ${s.pts} PTS • ${s.reb} REB • ${s.ast} AST`;
      } else if (a.actionType === "jumpball") {
        title = "Jump ball"; sub = a.playerNameI || ""; emoji = "⬆️";
      } else if (a.actionType === "violation") {
        title = `Violation ${a.subType || ""}`.trim(); sub = a.playerNameI || ""; emoji = "🚫";
      } else return;

      rows.push({ a, title, sub, sub2, details, streak, emoji, made: isMade });
    });
    return rows.reverse();
  }

  // Position mula sa ESPN roster, dahil starters lang ang may position sa NBA boxscore
  const rosters = {};
  function loadRoster(tri) {
    if (!tri || tri in rosters) return;
    rosters[tri] = null;
    getRosterIds(tri).then(map => {
      if (!Object.keys(map).length) { delete rosters[tri]; return; }
      rosters[tri] = map;
      if (openGame) render();
    });
  }

  // Injured: minarkahan mo (pindot sa mukha), o ayon sa ESPN injury report
  let marks = {};
  try { marks = JSON.parse(localStorage.getItem("nbaPropsHurtMarks") || "{}"); } catch (e) {}
  function isHurt(p) {
    const key = `${openGame}|${p.personId}`;
    if (key in marks) return marks[key];
    if (boxGame?.gameStatus !== 2 || p.played !== "1" || p.oncourt === "1") return false; // nasa court = naglalaro
    const inj = injuryMap[nameKey(p.name)];
    return !!inj && (inj.status === "OUT" || /(not|n't|questionable to|doubtful to) return/i.test(inj.detail || ""));
  }
  // Pindot sa player sa boxscore o Mythical 5: stats kada quarter
  $("feedList").addEventListener("click", e => {
    const row = e.target.closest(".rf-bx-row, .rf-m5-card");
    if (!row || !actions.length) return;
    e.stopPropagation();
    openQuarters(row.dataset.pid, row.classList.contains("hurt"));
  }, true);

  function openQuarters(pid, hurt, per = 0) {
    const id = Number(pid);
    const team = [boxGame?.awayTeam, boxGame?.homeTeam].find(t => t?.players?.some(p => Number(p.personId) === id));
    const me = team?.players.find(p => Number(p.personId) === id);
    if (!me) return;
    const head = (x, c = "") => `<img class="${c}" alt="" src="https://${nbaCdn}/headshots/nba/latest/260x190/${Number(x)}.png">`;
    const label = p => p > 4 ? `OT${p - 4}` : `Q${p}`;
    const periods = [...new Set([1, 2, 3, 4, ...actions.map(a => a.period)])].sort((a, b) => a - b);
    // Bilang mula sa play-by-play (per = 0 ay buong laro)
    const count = p => {
      const c = { PTS: 0, REB: 0, AST: 0, STL: 0, BLK: 0, TO: 0, PF: 0, OREB: 0, DREB: 0, FGM: 0, FGA: 0, TPM: 0, TPA: 0, FTM: 0, FTA: 0 };
      actions.filter(a => !p || a.period === p).forEach(a => {
        const made = a.shotResult === "Made";
        if (made && Number(a.assistPersonId) === id) c.AST++;
        if (Number(a.personId) !== id) return;
        if (a.actionType === "2pt" || a.actionType === "3pt") {
          c.FGA++; if (a.actionType === "3pt") c.TPA++;
          if (made) { c.FGM++; c.PTS += a.actionType === "3pt" ? 3 : 2; if (a.actionType === "3pt") c.TPM++; }
        }
        if (a.actionType === "freethrow") { c.FTA++; if (made) { c.FTM++; c.PTS++; } }
        if (a.actionType === "rebound") { c.REB++; c[a.subType === "offensive" ? "OREB" : "DREB"]++; }
        const k = { steal: "STL", block: "BLK", turnover: "TO", foul: "PF" }[a.actionType];
        if (k) c[k]++;
      });
      c.RT = c.PTS + .4 * c.FGM - .7 * c.FGA - .4 * (c.FTA - c.FTM) + .7 * c.OREB + .3 * c.DREB + c.STL + .7 * c.AST + .7 * c.BLK - .4 * c.PF - c.TO;
      return c;
    };
    const c = count(per), all = count(0), st = me.statistics || {};
    const pct = (m, a) => a ? (m / a * 100).toFixed(1) : "0";
    const cell = (k, v, col = "") => `<span><b style="color:${col}">${v}</b><small>${k}</small></span>`;
    const pm = Number(st.plusMinusPoints) || 0;
    const min = /PT(\d+)M/.exec(st.minutesCalculated || st.minutes || "");
    const byQ = periods.map(p => [p, count(p).RT]);
    const top = Math.max(1, ...byQ.map(x => x[1]));
    const fed = {};
    actions.filter(a => a.shotResult === "Made" && Number(a.assistPersonId) === id && (!per || a.period === per)).forEach(a => {
      const f = fed[a.personId] || (fed[a.personId] = { n: 0, pts: 0 });
      f.n++; f.pts += a.actionType === "3pt" ? 3 : 2;
    });
    const nameOf = x => team.players.find(p => Number(p.personId) === Number(x))?.name || "";
    const plays = actions.filter(a => Number(a.personId) === id && a.description && (!per || a.period === per)).slice(-8).reverse();
    let box = $("qBox");
    if (!box) { document.body.insertAdjacentHTML("beforeend", `<div id="qBox"></div>`); box = $("qBox"); }
    box.innerHTML = `<div class="q-strip"><button data-x="close">‹</button>${team.players.filter(p => p.played === "1").map(p => `<span data-x="p" data-id="${Number(p.personId)}" class="${Number(p.personId) === id ? "on" : ""}">${head(p.personId)}<small>${p.statistics?.points ?? 0}</small></span>`).join("")}</div>
      <div class="q-head">${head(id)}<div><span>${esc(me.name)} • ${esc(team.teamTricode)}</span><p><b>${all.PTS}</b> pts <b>${all.REB}</b> reb <b>${all.AST}</b> ast</p></div></div>
      <div class="q-grid">${cell("MIN", per ? "-" : min ? Number(min[1]) : 0)}${cell("PTS", c.PTS)}${cell("REB", c.REB)}${cell("AST", c.AST)}${cell("STL", c.STL)}${cell("BLK", c.BLK)}${cell("+/-", per ? "-" : pm, per ? "" : pm < 0 ? "#ef4444" : "#10b981")}${cell("FG%", pct(c.FGM, c.FGA))}${cell("FG", `${c.FGM}/${c.FGA}`)}${cell("3FG", `${c.TPM}/${c.TPA}`)}${cell("FTS", `${c.FTM}/${c.FTA}`)}${cell("TO", c.TO)}${cell("PF", c.PF)}${cell("OREB", c.OREB)}${cell("DREB", c.DREB)}${cell("TS%", pct(c.PTS, 2 * (c.FGA + .44 * c.FTA)))}</div>
      <div class="q-tabs">${[0, ...periods].map(p => `<button data-x="q" data-q="${p}" class="${p === per ? "on" : ""}">${p ? label(p) : "All"}</button>`).join("")}</div>
      <h3>Rating breakdown</h3>
      <div class="q-bars">${byQ.map(([p, v]) => `<div><em>${v.toFixed(1)}</em><i style="height:${Math.max(2, v / top * 90)}px"></i>${label(p)}</div>`).join("")}</div>
      ${Object.keys(fed).length ? `<h3>Assist breakdown</h3>` + Object.entries(fed).sort((a, b) => b[1].n - a[1].n).map(([p, f]) => `<div class="q-row">${head(p)}<span>${esc(nameOf(p))} <small>${f.pts} pts</small></span><b>${f.n} ast</b></div>`).join("") : ""}
      ${plays.length ? `<h3>Plays</h3>` + plays.map(a => `<div class="q-row">${head(id)}<span><small>${esc(a.scoreAway)}-${esc(a.scoreHome)} • ${label(a.period)} ${clockRaw(a.clock).text}</small><br>${esc(a.description)}</span></div>`).join("") : ""}
      <div class="q-act"><button data-x="bet">➕ Add to bet</button><button data-x="season">Season stats & line</button><button data-x="hurt">${hurt ? "Remove injured" : "Mark injured"}</button></div>`;
    if (box.style.display !== "block") box.scrollTop = 0;
    box.style.display = "block";
    box.onclick = e => {
      const el = e.target.closest("[data-x]"), x = el?.dataset.x;
      if (!x) return;
      if (x === "q") return openQuarters(pid, hurt, Number(el.dataset.q));
      if (x === "p") return openQuarters(el.dataset.id, !!marks[`${openGame}|${el.dataset.id}`], per);
      box.style.display = "none";
      if (x === "season") openPlayer(me.name);
      if (x === "bet") { openBetForm(); $("betPlayer").value = me.name; chips(); }
      if (x === "hurt") {
        marks[`${openGame}|${pid}`] = !hurt;
        try { localStorage.setItem("nbaPropsHurtMarks", JSON.stringify(marks)); } catch (err) {}
        render();
      }
    };
  }

  function gameHtml() {
    const table = quarterScoresHtml(), a = boxGame?.awayTeam, h = boxGame?.homeTeam;
    if (!table) return `<div class="rf-empty">The game has not started yet.</div>`;
    const rows = [["FG%", "fieldGoalsPercentage"], ["3PM", "threePointersMade"], ["FTM", "freeThrowsMade"], ["REB", "reboundsTotal"], ["AST", "assists"], ["STL", "steals"], ["BLK", "blocks"], ["TO", "turnovers"]];
    const val = (t, k) => k.endsWith("Percentage") ? Number(((t.statistics?.[k] || 0) * 100).toFixed(1)) : Number(t.statistics?.[k]) || 0;
    // Takbo ng laro: lamang sa bawat oras (taas = away, baba = home)
    const secs = a => {
      const m = /PT(\d+)M([\d.]+)S/.exec(a.clock || ""), p = a.period, len = p > 4 ? 300 : 720;
      return (p > 4 ? 2880 + (p - 5) * 300 : (p - 1) * 720) + len - (m ? m[1] * 60 + Number(m[2]) : 0);
    };
    const pts = actions.filter(x => x.scoreAway !== undefined && x.period).map(x => [secs(x), x.scoreAway - x.scoreHome]);
    let flow = "";
    if (pts.length > 1) {
      const end = Math.max(2880, pts[pts.length - 1][0]), big = Math.max(5, ...pts.map(p => Math.abs(p[1])));
      const xy = pts.map(p => `${(p[0] / end * 320).toFixed(1)},${(60 - p[1] / big * 52).toFixed(1)}`).join(" ");
      flow = `<h3>Game flow</h3><small>${esc(a.teamTricode)} lead ↑ • ${esc(h.teamTricode)} lead ↓ • biggest ${big}</small>
        <svg viewBox="0 0 320 120" width="100%"><polygon points="0,60 ${xy} 320,60" fill="rgba(245,197,24,.25)"/><polyline points="${xy}" fill="none" stroke="#f5c518" stroke-width="1.5"/>
        <path d="M0 60H320M80 0V120M160 0V120M240 0V120" stroke="#3f3f46" stroke-width=".7" fill="none"/></svg>`;
    }
    const max = Math.max(1, ...[a, h].flatMap(t => (t.periods || []).map(q => q.score)));
    const bars = `<h3>Points per quarter</h3><div class="g-q">${(a.periods || []).slice(0, Math.max(4, boxGame.period || 4)).map((q, i) => {
      const o = h.periods[i]?.score || 0;
      return `<div><span><i style="height:${q.score / max * 90}px"><b>${q.score}</b></i><i class="h" style="height:${o / max * 90}px"><b>${o}</b></i></span>${periodLbl(i + 1)}</div>`;
    }).join("")}</div>`;
    const compare = `<h3>Team stats</h3>` + rows.map(([n, k]) => {
      const x = val(a, k), y = val(h, k), sum = x + y || 1;
      return `<div class="g-s"><p><b>${x}</b><span>${n}</span><b>${y}</b></p><div><i style="width:${x / sum * 100}%"></i><i class="h" style="width:${y / sum * 100}%"></i></div></div>`;
    }).join("");
    return `<div class="rf-game">${table}${flow}${bars}${compare}</div>`;
  }

  function renderTeamBoxscore(teamObj) {
    const list = $("feedList");
    if (!teamObj || !(teamObj.players || []).length) {
      list.innerHTML = `<div class="rf-empty">Loading team boxscore...</div>`;
      return;
    }

    const players = (teamObj.players || [])
      .filter(p => p.played === "1" || p.starter === "1")
      .sort((a, b) => {
        if (a.starter !== b.starter) return b.starter === "1" ? 1 : -1;
        return (b.statistics?.points || 0) - (a.statistics?.points || 0);
      });

    // Habang live lang hinahati; pagtapos ng laro, isang listahan ulit
    const live = boxGame?.gameStatus === 2 && players.some(p => p.oncourt === "1");

    loadRoster(teamObj.teamTricode);
    const roster = rosters[teamObj.teamTricode] || {};

    const row = p => {
      const hurt = isHurt(p);
      const found = roster[nameKey(p.name)];
      const pos = p.position || (found && found.pos !== "-" ? found.pos : "");
      const s = p.statistics || {};
      const pts = s.points ?? 0;
      const reb = s.reboundsTotal ?? 0;
      const ast = s.assists ?? 0;
      const stl = s.steals ?? 0;
      const blk = s.blocks ?? 0;
      const pm = Math.round(s.plusMinusPoints ?? 0);
      const fgm = s.fieldGoalsMade ?? 0, fga = s.fieldGoalsAttempted ?? 0;
      const tpm = s.threePointersMade ?? 0, tpa = s.threePointersAttempted ?? 0;
      const ftm = s.freeThrowsMade ?? 0, fta = s.freeThrowsAttempted ?? 0;
      const to = s.turnovers ?? 0, pf = s.foulsPersonal ?? 0;
      const oreb = s.reboundsOffensive ?? 0, dreb = s.reboundsDefensive ?? 0;

      const fgPct = fga ? ((fgm / fga) * 100).toFixed(1) : "0.0";
      const tsa = 2 * (fga + 0.44 * fta);
      const tsPct = tsa > 0 ? ((pts / tsa) * 100).toFixed(1) : "0.0";
      const fps = (pts + reb * 1.2 + ast * 1.5 + stl * 3 + blk * 3 - to).toFixed(1);

      const pmCls = pm > 0 ? " pos" : (pm < 0 ? " neg" : "");
      const pmTxt = pm > 0 ? `+${pm}` : `${pm}`;

      const stat = (v, l, cls = "") => `<div class="rf-bx-stat"><span class="rf-bx-val${cls}">${v}</span><span class="rf-bx-lbl">${l}</span></div>`;

      return `<div class="rf-bx-row${live ? (p.oncourt === "1" ? " oncourt" : " bench") : ""}${hurt ? " hurt" : ""}" data-pid="${Number(p.personId)}">
        <div class="rf-bx-ava" title="Tap to mark or unmark as injured">
          <img alt="" src="https://${nbaCdn}/headshots/nba/latest/260x190/${Number(p.personId)}.png" onerror="this.style.visibility='hidden'">
        </div>
        <div class="rf-bx-right">
          <div class="rf-bx-head">
            <span class="rf-bx-name">${esc(p.nameI || p.name)}</span>
            ${pos ? `<span>• ${esc(pos)}</span>` : ""}
            ${p.starter === "1" ? `<span class="rf-bx-s" title="Starter">S</span>` : ""}
            ${hurt ? `<span class="rf-bx-inj">🚑 INJURED</span>` : ""}
          </div>
          <div class="rf-bx-scroll">
            ${stat(parseMin(s.minutes), "MIN")}
            ${stat(pts, "PTS")}
            ${stat(reb, "REB")}
            ${stat(ast, "AST")}
            ${stat(stl, "STL")}
            ${stat(blk, "BLK")}
            ${stat(pmTxt, "+/-", pmCls)}
            ${stat(fgPct, "FG%")}
            ${stat(`${fgm}/${fga}`, "FG")}
            ${stat(`${tpm}/${tpa}`, "3FG")}
            ${stat(`${ftm}/${fta}`, "FTS")}
            ${stat(to, "TO")}
            ${stat(pf, "PF")}
            ${stat(oreb, "OREB")}
            ${stat(dreb, "DREB")}
            ${stat(tsPct, "TS%")}
            ${stat(fps, "FPS")}
          </div>
        </div>
      </div>`;
    };

    const section = (title, group, cls) => group.length
      ? `<div class="rf-bx-sec${cls}"><span>${title}</span><span>${group.length}</span></div>${group.map(row).join("")}` : "";
    const sx = {};
    list.querySelectorAll(".rf-bx-row").forEach(r => { sx[r.dataset.pid] = r.querySelector(".rf-bx-scroll").scrollLeft; });
    list.innerHTML = live
      ? section("🟢 NASA COURT", players.filter(p => p.oncourt === "1"), " on")
        + section("🪑 BANGKO", players.filter(p => p.oncourt !== "1"), "")
      : players.map(row).join("");

    list.querySelectorAll(".rf-bx-scroll").forEach(el => { attachDragScroll(el, 1.5); el.scrollLeft = sx[el.closest(".rf-bx-row").dataset.pid] || 0; });
  }

  function renderMythical5() {
    const list = $("feedList");
    const away = boxGame?.awayTeam, home = boxGame?.homeTeam;
    if (!away && !home) {
      list.innerHTML = `<div class="rf-empty">Loading Mythical 5...</div>`;
      return;
    }

    const pool = [];
    [away, home].forEach(team => {
      if (!team) return;
      const tri = team.teamTricode || "";
      (team.players || []).forEach(p => {
        if (p.played !== "1" && p.starter !== "1") return;
        const s = p.statistics || {};
        const mins = Number(parseMin(s.minutes)) || 0;
        if (mins < 5) return;

        const pts = s.points ?? 0;
        const reb = s.reboundsTotal ?? 0;
        const ast = s.assists ?? 0;
        const stl = s.steals ?? 0;
        const blk = s.blocks ?? 0;
        const to = s.turnovers ?? 0;
        const pf = s.foulsPersonal ?? 0;
        const pm = s.plusMinusPoints ?? 0;
        const fgm = s.fieldGoalsMade ?? 0, fga = s.fieldGoalsAttempted ?? 0;
        const ftm = s.freeThrowsMade ?? 0, fta = s.freeThrowsAttempted ?? 0;

        const tsa = 2 * (fga + 0.44 * fta);
        const tsPct = tsa > 0 ? (pts / tsa) * 100 : 0;
        const fgPct = fga > 0 ? (fgm / fga) * 100 : 0;

        // Game impact (Game Score-inspired) + efficiency & +/- weight
        const gameScore = pts + 0.4 * fgm - 0.7 * fga - 0.4 * (fta - ftm) + 0.7 * (s.reboundsOffensive ?? 0) + 0.3 * (s.reboundsDefensive ?? 0) + stl + 0.7 * ast + 0.7 * blk - 0.4 * pf - to;
        const effFactor = Math.min(1.25, Math.max(0.75, (tsPct || fgPct || 50) / 56));
        const score = gameScore * effFactor + pm * 0.35;

        pool.push({
          personId: p.personId,
          name: p.nameI || p.name,
          pos: p.position || "",
          tri,
          pts, reb, ast, stl, blk, to, pm: Math.round(pm),
          tsPct: tsPct.toFixed(1),
          fgPct: fgPct.toFixed(1),
          score
        });
      });
    });

    const top5 = pool.sort((a, b) => b.score - a.score).slice(0, 5);
    if (!top5.length) {
      list.innerHTML = `<div class="rf-empty">Not enough stats yet for the Mythical 5.</div>`;
      return;
    }

    const tiers = [
      { key: "platinum", label: "Platinum" },
      { key: "gold", label: "Gold" },
      { key: "silver", label: "Silver" },
      { key: "bronze", label: "Bronze" },
      { key: "bronze", label: "Bronze" }
    ];

    list.innerHTML = `<div class="rf-m5-wrap">` + top5.map((p, i) => {
      const t = tiers[i];
      const pmTxt = p.pm > 0 ? `+${p.pm}` : `${p.pm}`;
      return `<div class="rf-m5-card ${t.key}" data-pid="${Number(p.personId)}">
        <div class="rf-m5-tier">
          <div class="rf-m5-badge">${t.label}</div>
          <div class="rf-m5-idx">${p.score.toFixed(1)}</div>
          <div class="rf-m5-subidx">Impact Index</div>
        </div>
        <div class="rf-m5-ava">
          <img class="face" alt="" src="https://${nbaCdn}/headshots/nba/latest/260x190/${Number(p.personId)}.png" onerror="this.style.visibility='hidden'">
          <img class="team" alt="" src="${teamLogo(p.tri)}" onerror="this.style.display='none'">
        </div>
        <div class="rf-m5-info">
          <div class="rf-m5-name">#${i + 1} ${esc(p.name)}</div>
          <div class="rf-m5-meta">${esc(p.tri)}${p.pos ? ` • ${esc(p.pos)}` : ""}</div>
          <div class="rf-m5-stats">
            <div class="rf-m5-pill"><span>PTS</span>${p.pts}</div>
            <div class="rf-m5-pill"><span>REB</span>${p.reb}</div>
            <div class="rf-m5-pill"><span>AST</span>${p.ast}</div>
            <div class="rf-m5-pill"><span>TS%</span>${p.tsPct}%</div>
            <div class="rf-m5-pill"><span>FG%</span>${p.fgPct}%</div>
            <div class="rf-m5-pill"><span>+/-</span>${pmTxt}</div>
          </div>
        </div>
      </div>`;
    }).join("") + `</div>`;
  }

  const phTime = iso => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
  const currentGame = () => (window.allSlateCache || []).find(x => x.gameId === openGame);

  // Sariling taya ng viewer: naka-save lang sa phone niya
  const BETS_KEY = "nbaViewerBets";
  const STAT_LABELS = { PTS: "PTS", REB: "REB", AST: "AST", TPM: "3PM", PRA: "PRA", PR: "P+R", PA: "P+A", RA: "R+A", STL: "STL", BLK: "BLK" };
  let viewerBets = {};
  try { viewerBets = JSON.parse(localStorage.getItem(BETS_KEY)) || {}; } catch (e) {}
  const saveBets = () => { try { localStorage.setItem(BETS_KEY, JSON.stringify(viewerBets)); } catch (e) {} };

  // Mga pick at taya sa larong ito, kasama ang kasalukuyang stat mula sa boxscore
  function myPicks() {
    const players = boxGame ? [...(boxGame.awayTeam?.players || []), ...(boxGame.homeTeam?.players || [])] : [];
    const isFinal = currentGame()?.gameStatus === 3 || boxGame?.gameStatus === 3;
    const own = (viewerBets[openGame] || []).map((x, i) => ({ ...x, own: i }));
    return own.concat((modelPicks[openGame] || []).filter(x => !x.void)).map(x => {
      const p = players.find(y => nameKey(y.name) === nameKey(x.name));
      let cur = null;
      if (p && boxGame.gameStatus !== 1) {
        const t = p.statistics || {};
        const v = { PTS: t.points, REB: t.reboundsTotal, AST: t.assists, TPM: t.threePointersMade, STL: t.steals, BLK: t.blocks };
        const parts = { PRA: ["PTS", "REB", "AST"], PR: ["PTS", "REB"], PA: ["PTS", "AST"], RA: ["REB", "AST"], SB: ["STL", "BLK"] }[x.stat] || [x.stat];
        cur = parts.reduce((m, k) => m + (v[k] || 0), 0);
      }
      const side = x.side || "OVER";
      let state = "";
      if (isFinal && p && p.played !== "1") state = "push dnp";
      else if (cur !== null && isFinal && cur === Number(x.line)) state = "push";
      else if (cur !== null) {
        if (side === "OVER") state = cur > x.line ? "hit" : isFinal ? "miss" : "";
        else state = cur > x.line ? "miss" : isFinal && cur < x.line ? "hit" : "";
      }
      return { ...x, side, cur, state, id: p ? String(p.personId) : String(x.personId || "") };
    });
  }

  // Nakatuping listahan (bawat laro, bawat seksyon)
  const FOLD_KEY = "nbaViewerFolds";
  let folds = {};
  try { folds = JSON.parse(localStorage.getItem(FOLD_KEY)) || {}; } catch (e) {}
  const saveFolds = () => { try { localStorage.setItem(FOLD_KEY, JSON.stringify(folds)); } catch (e) {} };
  const parlayOf = x => x.parlay || "Parlay 1"; // lumang taya na walang pangalan
  let pickView = "rec";
  function picksHtml() {
    const all = myPicks();
    const everyone = [boxGame?.awayTeam, boxGame?.homeTeam].flatMap(t => t?.players || []);
    const faceOf = n => { const p = everyone.find(y => nameKey(y.name) === nameKey(n)); return p ? `<img class="pk-face" alt="" src="https://${nbaCdn}/headshots/nba/latest/260x190/${Number(p.personId)}.png">` : ""; };
    const card = x => `<div class="rf-pick ${x.state}" data-pn="${esc(x.name)}" data-ps="${esc(x.stat)}">
<div><span>${faceOf(x.name)}${esc(x.name)}</span><span>${x.state === "hit" ? "✅ " : x.state === "miss" ? "❌ " : x.state === "push dnp" ? "DNP (void) " : x.state === "push" ? "➖ PUSH " : ""}${x.cur === null ? "-" : x.cur} / ${x.line}${x.own != null ? `<button class="rf-del" data-del="${x.own}" title="Alisin">✕</button>` : ""}</span></div>
<small>${x.side} ${x.line} ${esc(x.statLabel || x.stat)}</small>
<div class="rf-bar"><i style="width:${x.cur === null ? 0 : Math.min(100, x.cur / x.line * 100)}%"></i></div>
</div>`;
    const section = (key, title, list, isParlay) => {
      if (!list.length) return "";
      const hits = list.filter(x => x.state === "hit").length, misses = list.filter(x => x.state === "miss").length;
      let score = hits || misses ? ` • ✅ ${hits} ❌ ${misses}` : "";
      if (isParlay && misses) score += " • LOST";
      else if (isParlay && hits && hits === list.filter(x => !x.state.startsWith("push")).length) score += " • WON";
      const id = `${openGame}|${key}`;
      return `<div class="${folds[id] ? "shut" : ""}"><div class="rf-picks-title" data-fold="${esc(id)}">${title} (${list.length})${score} <span class="rf-fold"></span></div><div class="rf-picks">${list.map(card).join("")}</div></div>`;
    };
    const own = all.filter(x => x.own != null);
    if (pickView === "mine") return [...new Set(own.map(parlayOf))].map(n => section(`own:${n}`, `💰 ${esc(n)}`, own.filter(x => parlayOf(x) === n), true)).join("") ||
      `<div class="rf-empty">No bets yet. Tap “Add bet”.</div>`;
    if (currentGame()?.gameStatus === 1) return "";
    return section("model", myLocks[openGame] ? "🔒 LOCKED PICKS" : "🎯 RECOMMENDED PICKS", all.filter(x => x.own == null));
  }
  function fillParlays(selected) {
    const used = (viewerBets[openGame] || []).map(parlayOf);
    const names = [...new Set([...used, "Points parlay", "3PM parlay", "Assorted"])];
    $("betParlay").innerHTML = names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("") +
      `<option value="__new">➕ New name</option>`;
    $("betParlay").value = selected || used[used.length - 1] || names[0];
    $("betParlayName").value = "";
    $("betParlayName").style.display = "none";
  }
  function chips() {
    ["betParlay", "betPlayer", "betStat", "betSide"].forEach(id => {
      const sel = $(id);
      let box = $(id + "Chips");
      if (!box) {
        const title = { betParlay: "Parlay", betPlayer: "Player", betStat: "Stat", betSide: "Pick" }[id];
        sel.insertAdjacentHTML("beforebegin", `<label>${title}</label>` + (id === "betPlayer" ? `<input id="betFind" placeholder="🔍 Search player">` : ""));
        sel.insertAdjacentHTML("afterend", `<div class="bet-chips" id="${id}Chips"></div>`);
        sel.style.display = "none";
        box = $(id + "Chips");
        box.onclick = e => {
          const b = e.target.closest("button");
          if (!b) return;
          sel.value = b.dataset.v;
          if (sel.onchange) sel.onchange();
          chips();
        };
        if (id === "betPlayer") $("betFind").oninput = chips;
      }
      const find = id === "betPlayer" ? nameKey($("betFind").value) : "";
      box.innerHTML = [...sel.options].filter(o => o.value && (!find || nameKey(o.value).includes(find))).map(o =>
        `<button type="button" data-v="${esc(o.value)}" class="${o.value === sel.value ? "on" : ""}">${esc(id === "betStat" ? (o.value === "TPM" ? "3PM" : STAT_LABELS[o.value] || o.value) : o.text)}</button>`).join("");
    });
    if (!$("betMinus")) {
      $("betLine").insertAdjacentHTML("beforebegin", `<button type="button" id="betMinus">−</button>`);
      $("betLine").insertAdjacentHTML("afterend", `<button type="button" id="betPlus">+</button>`);
      const step = d => { const v = Number($("betLine").value); $("betLine").value = v ? Math.max(0.5, v + d) : 0.5; };
      $("betMinus").onclick = () => step(-1);
      $("betPlus").onclick = () => step(1);
    }
  }

  function openBetForm() {
    pickView = "mine";
    const g = currentGame();
    const names = new Set();
    [boxGame?.awayTeam, boxGame?.homeTeam].forEach(t => (t?.players || []).forEach(p => names.add(p.name)));
    if (g) preTeams(g).forEach(t => (preCache[t]?.players || []).forEach(p => names.add(p.name)));
    $("betPlayer").innerHTML = `<option value="">Choose a player</option>` +
      [...names].sort().map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
    $("betLine").value = "";
    fillParlays();
    $("betMsg").textContent = names.size ? "" : "No player list yet. Close and try again later.";
    if ($("betFind")) $("betFind").value = "";
    chips();
    $("betModal").style.display = "flex";
  }

  function quarterScoresHtml() {
    const a = boxGame?.awayTeam, h = boxGame?.homeTeam;
    if (!a?.periods?.length || !h?.periods?.length || boxGame.gameStatus === 1) return "";
    const count = Math.max(4, boxGame.period || 4);
    const nums = Array.from({ length: count }, (v, i) => i + 1);
    const row = t => `<tr><td>${esc(t.teamTricode)}</td>` + nums.map(n => {
      const q = t.periods.find(x => x.period === n);
      return `<td>${q && n <= (boxGame.period || 4) ? q.score : "-"}</td>`;
    }).join("") + `<td>${t.score}</td></tr>`;
    return `<table><tr><th></th>${nums.map(n => `<th>${periodLbl(n)}</th>`).join("")}<th>T</th></tr>${row(a)}${row(h)}</table>`;
  }

  // ---------- Bago magsimula ang laro: roster, season average, injury, at line ----------
  const preCache = {};
  function loadPreTeam(tri) {
    const hit = preCache[tri];
    if (!tri || (hit && (hit.players || hit.loading || Date.now() - hit.failedAt < 30000))) return;
    preCache[tri] = { loading: true };
    (async () => {
      const team = ALL_30_TEAMS.find(t => t.abbr === tri);
      if (!team) throw new Error(`Unknown team: ${tri}`);
      const res = await fetch(`https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${team.id}/roster`, { signal: AbortSignal.timeout(12000) });
      const athletes = (await res.json()).athletes || [];
      if (!athletes.length) throw new Error("walang roster");
      const players = await Promise.all(athletes.map(async a => ({
        id: a.id, jersey: a.jersey, name: a.fullName, tri, pos: a.position ? a.position.abbreviation : "",
        logs: await fetchEspnSeasonLog(a.fullName, a.id)
      })));
      preCache[tri] = { players };
    })().catch(() => { preCache[tri] = { failedAt: Date.now() }; })
      .finally(() => { if (openGame) render(); });
  }

  const injuryOf = name => injuryMap[nameKey(name)];
  const isOut = name => injuryOf(name)?.status === "OUT";
  const injTag = name => {
    const inj = injuryOf(name);
    return inj ? `<span class="rf-tag${inj.status === "OUT" ? "" : " gtd"}" title="${esc(inj.detail || "")}">${esc(inj.status)}</span>` : "";
  };
  const face = id => id ? `<img class="rf-face" alt="" src="https://${espnCdn}/i/headshots/nba/players/full/${Number(id)}.png" onerror="this.style.visibility='hidden'">` : `<span class="rf-face"></span>`;

  // Season at huling 5 average, hindi kasama ang mga larong hindi naglaro
  function averages(logs) {
    const played = (logs?.MIN || []).map((m, i) => i).filter(i => logs.MIN[i] > 0);
    if (!played.length) return null;
    const newest = [...played].sort((a, b) => String(logs.labels[b]).localeCompare(String(logs.labels[a])));
    const avg = (idx, k) => idx.reduce((m, i) => m + logs[k][i], 0) / idx.length;
    const set = idx => ({ MIN: avg(idx, "MIN"), PTS: avg(idx, "PTS"), REB: avg(idx, "REB"), AST: avg(idx, "AST"), TPM: avg(idx, "TPM") });
    return { gp: played.length, season: set(newest), last5: set(newest.slice(0, 5)), newest };
  }

  function statsOf(player, stat) {
    const parts = { PRA: ["PTS", "REB", "AST"], PR: ["PTS", "REB"], PA: ["PTS", "AST"], RA: ["REB", "AST"], SB: ["STL", "BLK"] }[stat] || [stat];
    const a = averages(player?.logs);
    return a ? a.newest.slice(0, 5).map(i => parts.reduce((m, k) => m + (player.logs[k]?.[i] || 0), 0)) : [];
  }

  // Naka-save na FanDuel / book line lang, walang dagdag na API credits
  function savedLines(name) {
    return ["PTS", "REB", "AST", "TPM"].map(stat => {
      const key = bookKey(openGame, name, stat);
      const line = bookLines[key] ?? autoLines[key];
      if (line === undefined) return "";
      const o = bookLines[key] !== undefined ? bookOdds[key] : autoOdds[key];
      return `${stat === "TPM" ? "3PM" : stat} ${line}${o && o.point === line && o.over ? ` (${o.over.toFixed(2)})` : ""}`;
    }).filter(Boolean).join(" • ");
  }

  const preTeams = g => [g.awayTeam.teamTricode, g.homeTeam.teamTricode];

  const TEAM_COLORS = { ATL: "#c8102e", BOS: "#007a33", BKN: "#3f3f46", CHA: "#00788c", CHI: "#ce1141", CLE: "#860038", DAL: "#00538c", DEN: "#1d4280", DET: "#c8102e", GSW: "#1d428a", HOU: "#ce1141", IND: "#1d4280", LAC: "#1d428a", LAL: "#552583", MEM: "#5d76a9", MIA: "#98002e", MIL: "#00471b", MIN: "#236192", NOP: "#0c2340", NYK: "#006bb6", OKC: "#007ac1", ORL: "#0077c0", PHI: "#006bb6", PHX: "#1d1160", POR: "#e03a3e", SAC: "#5a2d81", SAS: "#4b5258", TOR: "#ce1141", UTA: "#3e2680", WAS: "#002b5c" };
  const teamColor = t => TEAM_COLORS[t] || "#334155";

  function prePicksHtml(g) {
    const picks = (modelPicks[openGame] || []).filter(x => !x.void);
    if (!picks.length) return `<div class="rf-empty">No recommended picks for this game yet.</div>`;
    const all = preTeams(g).flatMap(t => preCache[t]?.players || []);
    const titles = { PTS: "Player Points", AST: "Player Assists", REB: "Player Rebounds", TPM: "Threes" };
    const card = x => {
      const p = all.find(y => nameKey(y.name) === nameKey(x.name));
      const side = x.side || "OVER", stat = x.stat === "TPM" ? "3PM" : STAT_LABELS[x.stat] || x.stat;
      const passed = v => side === "OVER" ? v > x.line : v < x.line;
      const parts = { PRA: ["PTS", "REB", "AST"], PR: ["PTS", "REB"], PA: ["PTS", "AST"], RA: ["REB", "AST"], SB: ["STL", "BLK"] }[x.stat] || [x.stat];
      const newest = averages(p?.logs)?.newest || [];
      const vals = newest.map(i => parts.reduce((m, k) => m + (p.logs[k]?.[i] || 0), 0));
      const l10 = vals.slice(0, 10);
      const rate = a => a.length ? Math.round(a.filter(passed).length / a.length * 100) : null;
      const avg = a => a.length ? a.reduce((m, v) => m + v, 0) / a.length : null;
      const chance = x.prob != null ? Math.round(x.prob) : rate(l10);
      const need = x.odds ? Math.round(100 / x.odds) : null;
      const edge = x.prob != null && need != null ? Math.round(x.prob - 100 / x.odds) : null;
      const proj = x.proj != null ? Number(x.proj).toFixed(1) : avg(l10)?.toFixed(1);
      const mins = avg(newest.slice(0, 5).map(i => p.logs.MIN?.[i] || 0));
      const out = p ? (preCache[p.tri]?.players || []).filter(y => y !== p && /out/i.test(injuryOf(y.name)?.status || "")).map(y => y.name) : [];
      const f1 = v => v.toFixed(1), l5 = vals.slice(0, 5);
      const overUnder = side === "OVER" ? "Over" : "Under";
      // Average sa huling 10 laro na wala ang naka-OUT na kakampi
      const without = p ? (preCache[p.tri]?.players || []).filter(y => y !== p && out.includes(y.name) && y.logs).map(y => {
        const theirs = new Set((y.logs.dates || []).filter((d, i) => y.logs.MIN[i] > 0));
        const v = newest.slice(0, 10).map((i, n) => theirs.has(p.logs.dates[i]) ? null : vals[n]).filter(n => n != null);
        return theirs.size && v.length >= 2 ? `Without ${y.name}: ${f1(avg(v))} avg ${stat} (${v.length} of last ${l10.length} games)` : null;
      }).filter(Boolean).slice(0, 2) : [];
      const computed = [
        l10.length && `${overUnder} ${x.line} in ${l10.filter(passed).length} of last ${l10.length} (${rate(l10)}%), ${rate(vals)}% this season`,
        l5.length && `Last 5: ${l5.join(", ")} (avg ${f1(avg(l5))})`,
        vals.length && `Season average ${f1(avg(vals))} ${stat} in ${vals.length} games vs line ${x.line}`,
        l10.length && `Last ${l10.length} range: low ${Math.min(...l10)}, high ${Math.max(...l10)}`,
        mins != null && `Averaging ${f1(mins)} minutes in last 5`,
        x.proj != null && `Projection ${proj} vs line ${x.line}`,
        edge != null && (edge >= 5 ? `Good edge (+${edge}%)` : edge >= 0 ? `Thin edge (+${edge}%)` : `No value at this price (${edge}%)`),
        ...without,
        out.length && `Out: ${out.slice(0, 3).join(", ")}`
      ].filter(Boolean);
      // Mas unahin ang paliwanag galing sa desktop app kung naka-publish
      const why = x.why?.length ? [...x.why, ...(out.length ? [`Out: ${out.slice(0, 3).join(", ")}`] : [])] : computed;
      const top = Math.max(x.line * 1.2, ...l10, 1);
      const tile = (k, v) => v == null ? "" : `<span><small>${k}</small><b>${v}</b></span>`;
      return `<div class="pc" data-pn="${esc(x.name)}" data-ps="${esc(x.stat)}">
        <div class="pc-head">${p ? `<span class="pc-face" style="background:${teamColor(p.tri)}">${face(p.id)}<img alt="" src="${teamLogo(p.tri)}"></span>` : ""}
          <div><b>${esc(x.name)}</b><small>${esc(p?.tri || "")} ${injTag(x.name)}</small></div>
          ${chance != null ? `<i class="pc-ring" style="--p:${chance}"><em>${chance}%</em></i>` : ""}</div>
        <div class="pc-line">${side} ${x.line} ${esc(stat)}${x.odds ? `<span>@ ${Number(x.odds).toFixed(2)}</span>` : ""}</div>
        <div class="pc-tiles">${tile(x.proj != null ? "PROJECTION" : "L10 AVG", proj)}${tile("NEEDS", need == null ? null : need + "%")}${tile("EDGE", edge == null ? null : (edge >= 0 ? "+" : "") + edge + "%")}${need == null ? tile("L5 HIT", rate(vals.slice(0, 5)) == null ? null : rate(vals.slice(0, 5)) + "%") : ""}</div>
        ${l10.length ? `<div class="pc-chart">${[...l10].reverse().map(v => `<u class="${passed(v) ? "ok" : ""}" style="height:${Math.max(4, v / top * 100)}%"><s>${v}</s></u>`).join("")}<hr style="bottom:${x.line / top * 100}%"></div><small class="pc-note">Last ${l10.length} games • yellow = line ${x.line}${x.prob == null ? " • % = last 10 hit rate" : ""}</small>` : `<small class="pc-note">No game log yet.</small>`}
        ${why.length ? `<details onclick="event.stopPropagation()"><summary>Why?</summary><ul>${why.map(w => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}
        ${x.dvp?.rank ? `<div class="pc-dvp">${x.dvp.label ? esc(x.dvp.label) : `🔴 #${Number(x.dvp.rank)} DEF vs ${esc(p?.pos || "position")}`}</div>` : ""}
      </div>`;
    };
    return `<div class="rf-picks-title">${myLocks[openGame] ? "🔒 LOCKED PICKS" : "🎯 RECOMMENDED PICKS"}</div>` +
      [...new Set(picks.map(x => x.stat))].map(s => `<div class="rf-group"><h3>${esc(titles[s] || STAT_LABELS[s] || s)}</h3><div>${picks.filter(x => x.stat === s).map(card).join("")}</div></div>`).join("");
  }

  function statsTable(rows) {
    const cols = ["PTS", "REB", "AST", "STL", "BLK", "TO", "MIN"];
    const mean = (p, k) => { const a = p.av.newest; return a.reduce((m, i) => m + (p.logs[k]?.[i] || 0), 0) / a.length; };
    const sum = (p, k) => p.av.newest.reduce((m, i) => m + (p.logs[k]?.[i] || 0), 0);
    const body = rows.filter(p => p.av).sort((a, b) => b.av.season.PTS - a.av.season.PTS).map(p =>
      `<tr data-pn="${esc(p.name)}"><td class="rf-who">${face(p.id)}<span>${esc(p.name)} ${injTag(p.name)}<small>${esc(p.pos)}${p.jersey ? ` · #${esc(p.jersey)}` : ""}</small></span></td><td>${p.av.gp}</td>${cols.map(k => `<td>${mean(p, k).toFixed(1)}</td>`).join("")}<td>${sum(p, "FGA") ? (sum(p, "FGM") / sum(p, "FGA") * 100).toFixed(1) : "-"}</td></tr>`).join("");
    return `<div class="rf-table"><table><tr><th>PLAYER</th><th>G</th>${cols.map(k => `<th>${k}</th>`).join("")}<th>FG%</th></tr>${body}</table></div>`;
  }

  function preHtml(g) {
    if (activeTab === "FEED") {
      const mins = Math.ceil((Date.parse(g.gameDateTimeUTC) - Date.now()) / 60000);
      const left = mins <= 0 ? "Starting soon" : mins >= 60 ? `${Math.floor(mins / 60)} hr ${mins % 60} min` : `${mins} min`;
      const day = new Date(g.gameDateTimeUTC).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "Asia/Manila" });
      return `<div class="rf-pre"><span>STARTS IN</span><b>${left}</b><span>${day} • ${phTime(g.gameDateTimeUTC)} (PH time)</span></div>` ;
    }
    if (activeTab === "MYTHICAL") return prePicksHtml(g);
    if (activeTab === "GAME") return gameHtml();

    const tris = [preTeams(g)[activeTab === "AWAY" ? 0 : 1]];
    const states = tris.map(t => preCache[t]);
    if (states.some(s => !s || s.loading)) return `<div class="rf-empty">Loading roster and season stats...</div>`;
    if (states.some(s => !s.players)) return `<div class="rf-empty">⚠️ Could not load the roster. Will retry shortly.</div>`;
    const rows = states.flatMap(s => s.players).map(p => ({ ...p, av: averages(p.logs) }));
    const fmt = v => v.toFixed(1);

    return statsTable(rows);
  }

  function renderPreGame(g) {
    preTeams(g).forEach(loadPreTeam);
    const list = $("feedList");
    const html = preHtml(g);
    // Huwag i-redraw kung walang nagbago, para hindi kumurap tuwing 5 segundo
    if (list.firstElementChild?.className === "rf-prewrap" && list.dataset.pre === html) return;
    list.dataset.pre = html;
    list.innerHTML = `<div class="rf-prewrap">${html}</div>`;
  }

  function renderSlate() {
    const slate = window.allSlateCache || [];
    const el = $("feedSlate");
    if (!slate.length) { el.innerHTML = ""; return; }
    const rank = x => x.gameStatus === 2 ? 0 : x.gameStatus === 1 ? 1 : 2;
    const time = x => Date.parse(x.gameDateTimeUTC) || 0;
    const sorted = [...slate].sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? time(b) - time(a) : time(a) - time(b)));
    el.innerHTML = sorted.map(x => {
      const a = x.awayTeam, h = x.homeTeam;
      const aSc = Number(a.score) || 0, hSc = Number(h.score) || 0;
      const st = x.gameStatus === 3 ? "Final" : x.gameStatus === 2 ? (x.gameStatusText || "LIVE") : x.gameDateTimeUTC ? phTime(x.gameDateTimeUTC) : "Pre";
      return `<div class="rf-mini${x.gameId === openGame ? " active" : ""}" data-gid="${esc(x.gameId)}">
        <div class="rf-mini-st">${esc(st)}</div>
        <div class="rf-mini-sc">
          <img src="${teamLogo(a.teamTricode)}" onerror="this.style.visibility='hidden'">
          <span class="${aSc > hSc ? "win" : ""}">${aSc}</span>
          <span style="color:#52525b">-</span>
          <span class="${hSc > aSc ? "win" : ""}">${hSc}</span>
          <img src="${teamLogo(h.teamTricode)}" onerror="this.style.visibility='hidden'">
        </div>
      </div>`;
    }).join("");
    el.querySelectorAll(".rf-mini").forEach(btn => {
      btn.onclick = () => {
        const gid = btn.dataset.gid;
        if (gid === openGame) return;
        openGame = gid; resetView();
        $("feedPlayer").innerHTML = "";
        $("feedPlayer").value = "ALL";
        $("feedList").innerHTML = `<div class="rf-empty">Loading...</div>`;
        render(); load();
      };
    });
    attachDragScroll(el, 1.6);
  }

  function resetView() {
    filter = "ALL"; activeTab = "FEED"; actions = []; boxGame = null; busy = false; quarter = 0; onlyPicks = false;
    stamp(""); $("feedList").scrollTop = 0;
  }

  function render() {
    window.feedGameId = openGame;
    loadCareer();
    const g = (window.allSlateCache || []).find(x => x.gameId === openGame);
    const last = actions[actions.length - 1] || {};
    const isFinal = g && g.gameStatus === 3;
    const isLive = g && g.gameStatus === 2;
    const awayTri = g?.awayTeam?.teamTricode || boxGame?.awayTeam?.teamTricode || "";
    const homeTri = g?.homeTeam?.teamTricode || boxGame?.homeTeam?.teamTricode || "";

    renderSlate();

    const total = (x, y) => (Number(x) || 0) + (Number(y) || 0);
    const usePbp = !!g && total(last.scoreAway, last.scoreHome) >= total(g.awayTeam.score, g.homeTeam.score);
    const awayScore = Number(g ? (usePbp ? last.scoreAway : g.awayTeam.score) : 0) || 0;
    const homeScore = Number(g ? (usePbp ? last.scoreHome : g.homeTeam.score) : 0) || 0;
    const dateStr = g?.gameDateTimeUTC
      ? new Date(g.gameDateTimeUTC).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })
      : "";
    const statusTxt = isFinal ? "Final" : (last.period ? `${periodLbl(last.period)} ${clockRaw(last.clock).text}` : (g?.gameStatus === 1 && g.gameDateTimeUTC ? phTime(g.gameDateTimeUTC) : g?.gameStatusText || "Pre-Game"));
    const isPre = g?.gameStatus === 1 && !actions.length;

    $("feedHero").innerHTML = g ? `
      <div class="rf-side">
        <img class="rf-hlogo" src="${teamLogo(awayTri)}" onerror="this.style.visibility='hidden'">
        <div>
          <div class="rf-hscore${awayScore >= homeScore ? " lead" : ""}">${isPre ? `${g.awayTeam.wins ?? 0}-${g.awayTeam.losses ?? 0}` : awayScore}</div>
          <div class="rf-hname">${esc(teamName(awayTri))}</div>
        </div>
      </div>
      <div class="rf-center">
        <div class="rf-status${isLive ? " live" : ""}">${esc(statusTxt)}</div>
        <div class="rf-date">${esc(dateStr)}</div>
      </div>
      <div class="rf-side home">
        <div>
          <div class="rf-hscore${homeScore >= awayScore ? " lead" : ""}">${isPre ? `${g.homeTeam.wins ?? 0}-${g.homeTeam.losses ?? 0}` : homeScore}</div>
          <div class="rf-hname">${esc(teamName(homeTri))}</div>
        </div>
        <img class="rf-hlogo" src="${teamLogo(homeTri)}" onerror="this.style.visibility='hidden'">
      </div>` : "";

    $("feedTabs").innerHTML = `
      <button class="rf-tab${activeTab === "FEED" ? " active" : ""}" data-tab="FEED">Feed ▾</button>
      <button class="rf-tab${activeTab === "MYTHICAL" ? " active" : ""}" data-tab="MYTHICAL">Picks</button>
      <button class="rf-tab${activeTab === "GAME" ? " active" : ""}" data-tab="GAME">Game</button>
      <button class="rf-tab${activeTab === "AWAY" ? " active" : ""}" data-tab="AWAY">${esc(awayTri || "Away")}</button>
      <button class="rf-tab${activeTab === "HOME" ? " active" : ""}" data-tab="HOME">${esc(homeTri || "Home")}</button>`;
    $("feedTabs").querySelectorAll(".rf-tab").forEach(b => {
      b.onclick = () => {
        activeTab = b.dataset.tab;
        $("feedList").scrollTop = 0;
        render();
      };
    });

    $("feedBetBar").style.display = activeTab === "MYTHICAL" ? "" : "none";
    const isFeedTab = activeTab === "FEED";
    $("feedFilterBar").style.display = isFeedTab && !isPre ? "flex" : "none";
    $("feedScores").innerHTML = "";
    const tracker = $("feedPicks"), keepPicks = tracker.scrollTop;
    const html = picksHtml();
    // sa pre-game, may sariling cards na ang picks, kaya taya lang ang nasa taas
    tracker.innerHTML = isPre && !(viewerBets[openGame] || []).length ? "" : html;
    const onPicks = activeTab === "MYTHICAL";
    tracker.style.display = onPicks && tracker.innerHTML ? "" : "none";
    $("feedList").style.display = onPicks && (pickView === "mine" || (!isPre && tracker.innerHTML)) ? "none" : "";
    if (onPicks) {
      const n = (viewerBets[openGame] || []).length;
      $("pickSeg").innerHTML = [["rec", "🎯 Recommended"], ["mine", `💰 My bets${n ? ` (${n})` : ""}`]].map(([v, t]) => `<button data-v="${v}" class="${pickView === v ? "on" : ""}">${t}</button>`).join("");
    }
    if (onPicks) $("feedCard").classList.remove("compact");
    tracker.scrollTop = keepPicks;

    if (isPre) { renderPreGame(g); return; }
    if (activeTab === "GAME") { $("feedList").innerHTML = gameHtml(); return; }

    if (activeTab === "MYTHICAL") {
      $("feedList").innerHTML = `<div class="rf-empty">No picks for this game.</div>`;
      return;
    }
    if (activeTab === "AWAY" || activeTab === "HOME") {
      renderTeamBoxscore(activeTab === "AWAY" ? boxGame?.awayTeam : boxGame?.homeTeam);
      return;
    }

    const mine = new Set(myPicks().map(x => x.id).filter(Boolean));
    if (!mine.size) onlyPicks = false;
    $("feedMine").style.display = mine.size ? "" : "none";
    $("feedMine").classList.toggle("on", onlyPicks);
    const lastQ = Math.max(4, ...actions.map(a => a.period || 0));
    $("feedQuarters").innerHTML = [0, ...Array.from({ length: lastQ }, (v, i) => i + 1)]
      .map(n => `<button class="rf-chip${quarter === n ? " on" : ""}" data-q="${n}">${n ? periodLbl(n) : "All"}</button>`).join("");

    const players = new Map();
    actions.forEach(a => {
      if (a.personId && a.playerNameI) players.set(String(a.personId), `${a.playerNameI} (${a.teamTricode || ""})`);
    });
    const sel = $("feedPlayer");
    if (sel.options.length !== players.size + 1) {
      sel.innerHTML = `<option value="ALL">All players</option>` +
        [...players].sort((x, y) => x[1].localeCompare(y[1])).map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join("");
      sel.value = filter;
    }

    const list = $("feedList");
    const keep = list.scrollTop, before = list.scrollHeight;
    const rows = buildRows(actions).filter(r => {
      if (quarter && (r.isDivider ? r.period : r.a.period) !== quarter) return false;
      if (r.isDivider) return filter === "ALL" && !onlyPicks;
      if (onlyPicks && !mine.has(String(r.a.personId)) && !mine.has(String(r.a.assistPersonId))) return false;
      if (filter !== "ALL" && String(r.a.personId) !== filter && String(r.a.assistPersonId) !== filter) return false;
      return true;
    });

    const picksNow = myPicks();
    list.innerHTML = rows.map(r => {
      if (r.isDivider) return `<div class="rf-divider">${esc(r.text)}</div>`;
      const c = clockRaw(r.a.clock);
      const clutch = r.a.period >= 4 && c.min < 2;
      const hot = String(r.streak || "").startsWith("🔥");
      // Tuloy ang galaw ng apoy kahit nagre-refresh ang listahan
      const now = performance.now() / 1000;
      const fire = hot ? `<span class="rf-fire">${[-4, 8, 19, 30, 40].map((x, i) => `<i style="left:${x}px;--d:-${((now + i * .31) % .8).toFixed(2)}s"></i>`).join("")}</span>` : "";
      return `<div class="rf-row${r.made ? " made" : ""}${hot ? " onfire" : ""}" style="--t:-${(now % 1.4).toFixed(2)}s">
        <div class="rf-ava-wrap" data-pid="${Number(r.a.personId)}">${fire}
          <img class="rf-img" alt="" src="https://${nbaCdn}/headshots/nba/latest/260x190/${Number(r.a.personId)}.png" onerror="this.style.visibility='hidden'">
          <img class="rf-tbadge" alt="" src="${teamLogo(r.a.teamTricode)}" onerror="this.style.display='none'">
          ${r.emoji ? `<span class="rf-ebadge">${r.emoji}</span>` : ""}
        </div>
        <div class="rf-body">
          <div class="rf-meta">
            <img src="${teamLogo(awayTri)}" onerror="this.style.display='none'">
            <span>${esc(r.a.scoreAway)}-${esc(r.a.scoreHome)}</span>
            <img src="${teamLogo(homeTri)}" onerror="this.style.display='none'">
            <span class="rf-clock${clutch ? " clutch" : ""}">${periodLbl(r.a.period)} ${c.text}</span>
          </div>
          <div class="rf-title">${esc(r.title)}${picksNow.filter(x => x.id === String(r.a.personId)).filter((x, i, l) => l.findIndex(y => y.side === x.side && y.line === x.line && y.stat === x.stat) === i).map(x => `<span class="rf-tag pick" style="margin-left:6px">⭐ ${esc(x.side)} ${x.line} ${esc(x.statLabel || x.stat)}</span>`).join("")}</div>
          <div class="rf-sub">${esc(r.sub)}</div>
          ${r.sub2 ? `<div class="rf-sub">${esc(r.sub2)}</div>` : ""}
          ${r.details.map(d => `<div class="rf-streak">${esc(d)}</div>`).join("")}
        </div>
      </div>`;
    }).join("") || `<div class="rf-empty">No plays for this filter yet.</div>`;

    if (keep > 0) list.scrollTop = keep + list.scrollHeight - before;
  }

  function stamp(text) {
    let el = $("feedStamp");
    if (!el) {
      $("feedList").insertAdjacentHTML("beforebegin", '<div id="feedStamp" style="font-size:11px;color:#a1a1aa;text-align:center;padding:4px"></div>');
      el = $("feedStamp");
    }
    el.textContent = text;
  }

  async function load() {
    if (busy || !openGame) return;
    busy = true;
    const id = openGame;
    const g = currentGame();
    if (g && g.gameStatus === 1 && Date.now() < Date.parse(g.gameDateTimeUTC)) {
      stamp("");
      render();
      busy = false;
      return;
    }
    try {
      const [pbpRes, bxRes] = await Promise.all([
        fetch(`/api/playbyplay?gameId=${id}`, { signal: AbortSignal.timeout(12000) }).catch(() => null),
        fetch(`/api/boxscore?gameId=${id}`, { signal: AbortSignal.timeout(12000) }).catch(() => null)
      ]);
      if (id === openGame) {
        if (pbpRes && pbpRes.ok) {
          const pbp = await pbpRes.json();
          actions = pbp.game?.actions || [];
          stamp(`Last updated: ${new Date().toLocaleTimeString("en-US")}`);
        }
        if (bxRes && bxRes.ok) {
          const bx = await bxRes.json();
          boxGame = bx.game || null;
        }
        if (!pbpRes || !pbpRes.ok) stamp(`⚠️ Could not get new plays (${pbpRes ? "error " + pbpRes.status : "no response"}), retrying...`);
        render();
      }
    } catch (e) {
      if (id === openGame && !actions.length && !boxGame) {
        $("feedList").innerHTML = `<div class="rf-empty">No data. The game may not have started.</div>`;
      }
    }
    busy = false;
  }

  // Pagbalik sa app, kumuha agad ng bago
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });

  $("feedBtn").onclick = () => {
    if (!selectedGameId) return;
    openGame = selectedGameId; resetView();
    if (currentGame()?.gameStatus === 1) activeTab = "MYTHICAL";
    $("feedPlayer").innerHTML = "";
    $("feedList").innerHTML = `<div class="rf-empty">Loading...</div>`;
    $("feedBox").style.display = "flex";
    render(); load();
    clearInterval(timer);
    timer = setInterval(load, 5000);
  };
  $("feedMine").onclick = () => { onlyPicks = !onlyPicks; $("feedList").scrollTop = 0; render(); };
  $("feedQuarters").onclick = e => {
    if (!e.target.dataset.q) return;
    quarter = Number(e.target.dataset.q); $("feedList").scrollTop = 0; render();
  };
  $("feedPicks").onclick = e => {
    const del = e.target.closest(".rf-del");
    if (del) { viewerBets[openGame].splice(Number(del.dataset.del), 1); saveBets(); render(); return; }
    const title = e.target.closest("[data-fold]");
    if (!title) return;
    const id = title.dataset.fold;
    if (folds[id]) delete folds[id];
    else folds[id] = true;
    saveFolds();
    render();
  };
  $("feedAddBet").onclick = openBetForm;
  $("betParlay").onchange = () => {
    const custom = $("betParlay").value === "__new";
    $("betParlayName").style.display = custom ? "" : "none";
    if (custom) $("betParlayName").focus();
  };
  $("betCancel").onclick = () => { $("betModal").style.display = "none"; };
  $("betForm").onsubmit = e => {
    e.preventDefault();
    const name = $("betPlayer").value, stat = $("betStat").value, line = Number($("betLine").value);
    const parlay = $("betParlay").value === "__new" ? $("betParlayName").value.trim() : $("betParlay").value;
    if (!parlay) { $("betMsg").textContent = "Name your parlay."; return; }
    if (!name || !(line > 0)) { $("betMsg").textContent = "Choose a player and enter the line."; return; }
    (viewerBets[openGame] || (viewerBets[openGame] = [])).push({ parlay, name, stat, statLabel: STAT_LABELS[stat], line, side: $("betSide").value });
    saveBets();
    $("betModal").style.display = "none";
    delete folds[`${openGame}|own:${parlay}`]; saveFolds();
    render();
  };
  // ---------- Player card: pindutin ang player para makita ang stats (view-only) ----------
  document.head.insertAdjacentHTML("beforeend", `<style>
  .rf-card,.rf-pl,.rf-pick,.rf-m5-card,.rf-bx-head,.rf-ava-wrap{cursor:pointer}
  #plBox{position:fixed;inset:0;z-index:10500;background:rgba(0,0,0,.85);display:none;justify-content:center;align-items:center;padding:10px}
  #plCard{width:100%;max-width:460px;max-height:94vh;overflow-y:auto;background:#0f172a;border:1px solid #38bdf8;border-radius:16px;padding:12px;color:#f8fafc;font-family:sans-serif;font-size:12px;display:flex;flex-direction:column;gap:10px}
  .pl-hero{display:flex;gap:12px;align-items:center;border-radius:12px;padding:12px;background:linear-gradient(135deg,#7f1d3f,#0f172a 85%)}
  .pl-hero img{width:76px;height:76px;border-radius:50%;object-fit:cover;background:#1e293b}
  .pl-hero b{display:block;font-size:19px}.pl-hero div{flex:1;line-height:1.6;font-weight:700;color:#cbd5e1}
  .pl-hero div b{color:#fff}
  #plCard button{background:#1e293b;color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:8px 12px;font-weight:900;font-size:12px}
  #plCard button.on{background:#38bdf8;color:#082f49}
  .pl-hero #plClose{align-self:flex-start}
  .pl-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  .pl-line{justify-content:space-between;background:#1e293b;border-radius:10px;padding:8px 10px;font-weight:800;font-size:14px}
  .pl-line em{font-style:normal;font-size:20px;color:#38bdf8;margin:0 10px}
  .pl-tiles{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;text-align:center}
  .pl-tiles span{background:#151b2b;border:1px solid #2b3550;border-radius:8px;padding:6px 2px;font-size:15px;font-weight:900}
  .pl-tiles small{display:block;font-size:9px;color:#94a3b8;font-weight:800}
  .pl-verdict{border:1px solid var(--c);border-radius:12px;padding:10px}.pl-verdict>b{display:block;color:var(--c);font-size:14px;margin-bottom:8px}
  .pl-plot{position:relative;display:flex;align-items:flex-end;gap:4px;height:140px;margin-top:6px}
  .pl-col{flex:1;text-align:center;font-weight:800}.pl-col small{display:block;font-size:9px;color:#64748b}.pl-col i{display:block;border-radius:3px 3px 0 0}
  .pl-mark{position:absolute;left:0;right:0;border-top:2px dashed #facc15}
  .pl-x{display:flex;gap:4px;text-align:center;font-size:9px;color:#94a3b8;font-weight:800}.pl-x span{flex:1}
  .pl-log{width:100%;border-collapse:collapse;text-align:center}
  .pl-log th{color:#94a3b8;font-size:10px;padding:6px 2px}.pl-log td{border-top:1px solid #1e293b;padding:7px 2px}
  </style>`);
  document.body.insertAdjacentHTML("beforeend", `<div id="plBox"><div id="plCard"></div></div>`);

  const PL_STATS = { PTS: "PTS", REB: "REB", AST: "AST", TPM: "3PM" };
  const PL_PARTS = { PRA: ["PTS", "REB", "AST"], PR: ["PTS", "REB"], PA: ["PTS", "AST"], RA: ["REB", "AST"], SB: ["STL", "BLK"] };
  let pl = null; // bukas na player card

  async function openPlayer(name, wanted) {
    const g = currentGame();
    if (!g || !name) return;
    const mine = pl = { name, loading: true };
    $("plBox").style.display = "flex";
    drawPlayer();
    let found = null, tri = "";
    for (const t of preTeams(g)) {
      found = (await getRosterIds(t))[nameKey(name)];
      if (found) { tri = t; break; }
    }
    const logs = found ? await fetchEspnSeasonLog(name, found.id) : null;
    if (pl !== mine) return; // isinara o ibang player na
    const picks = (modelPicks[openGame] || []).filter(x => !x.void && nameKey(x.name) === nameKey(name));
    Object.assign(mine, { loading: false, tri, found, logs, picks, stat: wanted || picks[0]?.stat || "PTS", lines: {}, all: false });
    drawPlayer();
  }

  function drawPlayer() {
    const box = $("plCard");
    const close = `<button id="plClose">✕</button>`;
    if (pl.loading || !pl.logs) {
      box.innerHTML = `<div class="pl-row" style="justify-content:space-between"><b>${esc(pl.name)}</b>${close}</div><div class="rf-empty">${pl.loading ? "Loading stats..." : "No game log this season, or no connection."}</div>`;
      return;
    }
    const g = currentGame(), L = pl.logs, stat = pl.stat;
    const label = PL_STATS[stat] || { PR: "P+R", PA: "P+A", RA: "R+A", SB: "STL+BLK" }[stat] || stat;
    // Mga laro mula luma hanggang bago
    const games = (L.labels || []).map((l, i) => {
      const m = /^(\S*)\s+(vs|@)\s+(\S*)\s+\((.*)\)$/.exec(l) || [];
      return { date: m[1] || "", at: m[2] || "", opp: m[3] || "", res: m[4] || "", min: L.MIN[i], i,
        v: (PL_PARTS[stat] || [stat]).reduce((s, k) => s + (L[k]?.[i] || 0), 0) };
    }).sort((a, b) => a.date.localeCompare(b.date));
    const vals = games.map(x => x.v), last = games.slice(-10);
    const mean = a => a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0;
    const pick = pl.picks.find(x => x.stat === stat);
    const line = pl.lines[stat] ?? pick?.line ?? Math.max(0.5, Math.floor(mean(last.map(x => x.v))) - 0.5);
    const isPick = !!pick && pick.line === line;
    const side = isPick ? pick.side || "OVER" : "OVER";
    const hit = v => side === "UNDER" ? v < line : v > line;
    const rate = a => a.length ? Math.round(a.filter(x => hit(x.v)).length / a.length * 100) : 0;
    const color = p => p >= 70 ? "#10b981" : p >= 50 ? "#facc15" : "#ef4444";
    const tile = (k, v, c) => `<span><small>${k}</small><b style="color:${c || "#f8fafc"}">${v}</b></span>`;
    const home = games.filter(x => x.at !== "@"), away = games.filter(x => x.at === "@");
    const opp = preTeams(g).find(t => t !== pl.tri);
    const espnAbbr = { GSW: "GS", NOP: "NO", NYK: "NY", SAS: "SA", UTA: "UTAH", WAS: "WSH" };
    const h2h = games.filter(x => x.opp === opp || x.opp === espnAbbr[opp]);
    const boxP = [...(boxGame?.awayTeam?.players || []), ...(boxGame?.homeTeam?.players || [])].find(x => nameKey(x.name) === nameKey(pl.name));
    const s = boxP && boxGame.gameStatus !== 1 ? boxP.statistics || {} : null;
    const now = { PTS: s?.points, REB: s?.reboundsTotal, AST: s?.assists, TPM: s?.threePointersMade, STL: s?.steals, BLK: s?.blocks };
    const liveVal = s ? (PL_PARTS[stat] || [stat]).reduce((m, k) => m + (now[k] || 0), 0) : "-";
    const inj = injuryOf(pl.name);
    const when = new Date(g.gameDateTimeUTC).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

    // Hatol: galing sa naka-save na pick sa picks.json, kaya sa line lang na iyon
    let verdict = "";
    if (isPick && pick.prob != null) {
      const edge = pick.odds ? pick.prob - 100 / pick.odds : null;
      const rank = pick.dvp?.rank;
      const [text, c] = rank <= 9 ? [`⚠️ Tough defense (#${rank})`, "#f59e0b"]
        : edge === null ? ["➖ No odds, based on probability only", "#94a3b8"]
        : edge <= 0 ? ["❌ No value at this price", "#ef4444"]
        : pick.weak ? ["🟡 May value pero alanganin", "#f5c518"]
        : ["✅ This line looks playable", "#10b981"];
      verdict = `<div class="pl-verdict" style="--c:${c}"><b>${text}</b><div class="pl-tiles">${tile("TSANSA", `${Math.round(pick.prob)}%`)}${tile("KAILANGAN", pick.odds ? `${Math.round(100 / pick.odds)}%` : "-")}${tile("EDGE", edge === null ? "-" : `${edge > 0 ? "+" : ""}${Math.round(edge)}%`)}${tile("PROJECTION", pick.proj != null ? Number(pick.proj).toFixed(1) : "-")}</div></div>`;
    }

    const stats = [...new Set([...Object.keys(PL_STATS), ...pl.picks.map(x => x.stat), stat])];
    const max = Math.max(...last.map(x => x.v), line, 1) * 1.12;
    const cols = Object.keys(PL_STATS).filter(k => k !== stat);
    const rows = [...games].reverse().slice(0, pl.all ? games.length : 10).map(x =>
      `<tr><td>${x.date ? new Date(`${x.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "-"}</td>
      <td>${x.at} ${esc(x.opp)} <span style="color:${x.res === "W" ? "#10b981" : "#ef4444"}">${esc(x.res)}</span></td><td>${x.min}</td>
      <td style="font-weight:900;background:${hit(x.v) ? "rgba(16,185,129,.22)" : "rgba(239,68,68,.22)"}">${x.v}</td>${cols.map(k => `<td>${L[k]?.[x.i] ?? "-"}</td>`).join("")}</tr>`).join("");
    const avg10 = mean(last.map(x => x.v));

    box.innerHTML =
      `<div class="pl-hero" style="background:linear-gradient(135deg,${teamColor(pl.tri)},#0f172a 85%)"><img class="pl-logo" alt="" src="${teamLogo(pl.tri)}"><img alt="" src="https://${espnCdn}/i/headshots/nba/players/full/${Number(pl.found.id)}.png" onerror="this.style.visibility='hidden'">
        <div><b>${esc(pl.name)}</b>${esc(pl.tri)} • ${esc(pl.found.pos)} • vs ${esc(opp)} • ${when}<br>GP ${games.length} • SZN AVG ${mean(vals).toFixed(1)} • LIVE ${liveVal}<br>${inj ? injTag(pl.name) : `<span class="rf-tag pick">ACTIVE</span>`}</div>${close}</div>
      <div class="pl-row">${stats.map(k => `<button data-stat="${esc(k)}" class="${k === stat ? "on" : ""}">${esc(PL_STATS[k] || k)}</button>`).join("")}</div>
      <div class="pl-row pl-line"><span>${label} Line</span><span><button data-step="-1">-</button><em>${line}</em><button data-step="1">+</button></span></div>
      
      <div class="pl-tiles">${[["L5", games.slice(-5)], ["L10", last], ["SZN", games], [`HOME (${home.length})`, home], [`AWAY (${away.length})`, away]].map(([k, a]) => tile(k, a.length ? `${rate(a)}%` : "-", a.length ? color(rate(a)) : "")).join("")}</div>
      ${verdict}
      <div><b>LAST ${last.length} • ${label}</b>
        <div class="pl-plot">${last.map(x => `<div class="pl-col">${x.v}<small>${x.min}m</small><i style="height:${Math.max(3, Math.round(x.v / max * 100))}px;background:${hit(x.v) ? "#10b981" : "#ef4444"}"></i></div>`).join("")}<div class="pl-mark" style="bottom:${Math.round(line / max * 100)}px"></div></div>
        <div class="pl-x">${last.map(x => `<span>${esc(x.opp)}</span>`).join("")}</div></div>
      <b>MATCHUP vs ${esc(opp)}</b>${isPick && pick.dvp?.rank ? `<div class="pl-dvp">🟡 #${Number(pick.dvp.rank)} DEF vs ${esc(pl.found.pos)} (${esc(opp)})</div>` : ""}
      <div class="pl-tiles">${tile(`HIT vs ${opp}`, h2h.length ? `${h2h.filter(x => hit(x.v)).length}/${h2h.length}` : "-")}${tile("MIN (L5)", mean(games.slice(-5).map(x => x.min)).toFixed(1))}${tile("L10 AVG vs LINE", `${avg10.toFixed(1)} (${avg10 >= line ? "+" : ""}${(avg10 - line).toFixed(1)})`, avg10 > line ? "#10b981" : "#ef4444")}</div>
      ${h2h.length ? `<div class="pl-h2h"><b>🆚 vs ${esc(opp)} • ${label}</b><div>${h2h.filter(x => hit(x.v)).length}/${h2h.length} ${side === "UNDER" ? "under" : "over"} ${line}</div>${h2h.map(x => `<i class="${hit(x.v) ? "ok" : ""}">${x.v}</i>`).join("")}</div>` : ""}
      <b>ESPN GAME LOG (${games.length} GP)</b>
      <table class="pl-log"><tr><th>DATE</th><th>OPP</th><th>MIN</th><th>${label}</th>${cols.map(k => `<th>${PL_STATS[k]}</th>`).join("")}</tr>${rows}</table>
      ${games.length > 10 ? `<button id="plAll">${pl.all ? "Hide" : "Show all"}</button>` : ""}`;
    pl.line = line;
  }

  $("plBox").addEventListener("click", e => {
    if (e.target.id === "plBox" || e.target.id === "plClose") { $("plBox").style.display = "none"; pl = null; return; }
    const b = e.target.closest("button");
    if (!b || !pl || pl.loading) return;
    if (b.dataset.stat) pl.stat = b.dataset.stat;
    else if (b.dataset.step) pl.lines[pl.stat] = Math.max(0.5, pl.line + Number(b.dataset.step));
    else if (b.id === "plAll") pl.all = !pl.all;
    drawPlayer();
  });

  $("feedCard").addEventListener("click", e => {
    if (e.target.closest("button, select, .rf-bx-ava")) return; // mukha sa boxscore = injured mark pa rin
    const el = e.target.closest("[data-pn], .rf-bx-head, .rf-m5-card, .rf-ava-wrap");
    if (!el) return;
    let name = el.dataset.pn;
    if (!name) {
      const id = el.closest("[data-pid]")?.dataset.pid;
      name = [...(boxGame?.awayTeam?.players || []), ...(boxGame?.homeTeam?.players || [])].find(p => String(p.personId) === id)?.name;
    }
    openPlayer(name, el.dataset.ps);
  });

  // "My bet" nasa Mythical 5 lang
  $("feedList").addEventListener("scroll", () => {
    const l = $("feedList"), card = $("feedCard");
    if (l.scrollTop > 80 && l.scrollHeight - l.clientHeight > 250) card.classList.add("compact");
    else if (l.scrollTop < 10) card.classList.remove("compact");
  });
  $("feedTabs").after($("feedBetBar"), $("feedPicks"));
  $("feedBetBar").insertAdjacentHTML("afterbegin", `<div id="pickSeg"></div>`);
  $("pickSeg").onclick = e => {
    const b = e.target.closest("button");
    if (b) { pickView = b.dataset.v; render(); }
  };
  $("feedClose").style.display = "none"; // viewer: ito lang ang screen
  $("feedBtn").style.display = "none";
  $("feedPlayer").onchange = e => { filter = e.target.value; $("feedList").scrollTop = 0; render(); };
})();
