// ============================================================================
// HJ COMMAND DECK v4.2 PRO — Interactive SOC Workspace & View Renderer
// ============================================================================

(function () {
  const D = window.HJ_DATA;
  const E = window.HJ_ENGINE;
  const STORAGE_KEY = "hj_soc_state_v42";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.alerts) && Array.isArray(parsed.cases)) {
          return parsed;
        }
      }
    } catch (_) {}
    return {
      view: "dash",
      tenant: "global",
      timeRange: "24h",
      searchQuery: "",
      mitreFilter: "",
      selectedAlertId: D.alerts[0].id,
      selectedPacketNo: D.packets[0].no,
      selectedTimelineIdx: 0,
      selectedStoryNode: "n_mimi",
      inspectorOpen: true,
      analystName: "H. Sharma",
      watermarkOpacity: 0.04,
      iocDecayMaxDays: 90,
      hideStaleIocs: false,
      queryInput: "index=security_logs severity>=HIGH | stats count by rule_name, host | limit 50",
      queryDialect: "SPL",
      assetsTab: "cmdb",
      casesTab: "kanban",
      handoverChecklist: [
        { text: "Monitor isolated host HR-SRV04 for forensic imaging", done: true },
        { text: "Validate credential rotation for compromised account jsmith", done: false },
        { text: "Review firewall block policy for IOC feed update #304 (198.51.100.42)", done: false },
        { text: "Deploy Wazuh/EDR or NDR tap on agentless subnet host 10.0.4.19", done: false }
      ],
      alerts: deepClone(D.alerts),
      cases: deepClone(D.cases),
      playbooks: deepClone(D.playbooks),
      iocs: deepClone(D.iocs),
      vulnerabilities: deepClone(D.vulnerabilities),
      assets: deepClone(D.assets),
      honeypots: deepClone(D.honeypots),
      basSimulations: deepClone(D.basSimulations),
      packets: deepClone(D.packets)
    };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function toast(msg, kind = "info") {
    const stack = document.getElementById("toastStack");
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function getSelectedAlert() {
    return state.alerts.find((a) => a.id === state.selectedAlertId) || state.alerts[0];
  }

  function getFilteredAlerts() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.alerts.filter((a) => {
      if (state.tenant !== "global" && a.tenant !== state.tenant && a.tenant !== "global") return false;
      if (state.mitreFilter && !a.mitreTactic.toLowerCase().includes(state.mitreFilter.toLowerCase())) return false;
      if (!q) return true;
      return JSON.stringify(a).toLowerCase().includes(q);
    });
  }

  function updateFooterAndHeader() {
    const t = D.tenants[state.tenant] || D.tenants.global;
    document.getElementById("footerSensorHealth").textContent = t.sensorHealth;
    document.getElementById("footerIngestEps").textContent = t.ingestEps;
    document.getElementById("footerRetention").textContent = `${t.hotRetentionDays}d Hot (CERT-In Ready) · ${t.storagePct}% Storage`;
    const triggeredDecoys = state.honeypots.filter((h) => h.status === "TRIGGERED").length;
    document.getElementById("footerDeception").textContent = `${state.honeypots.length} Decoys (${triggeredDecoys} Triggered)`;
    document.getElementById("analystDisplayName").textContent = state.analystName;

    const critOpen = state.alerts.filter((a) => a.severity === "CRITICAL" && a.status !== "Closed").length;
    document.getElementById("bellCount").textContent = String(critOpen + triggeredDecoys);

    document.documentElement.style.setProperty("--watermark-opacity", String(state.watermarkOpacity));
    const insp = document.getElementById("rightInspector");
    const toggleBtn = document.getElementById("btnToggleInspector");
    if (state.inspectorOpen) {
      insp.classList.remove("collapsed");
      toggleBtn.classList.add("active");
    } else {
      insp.classList.add("collapsed");
      toggleBtn.classList.remove("active");
    }
  }

  // -------------------- SVG CHARTS --------------------
  function renderSparkline(points, color = "#F97316") {
    const w = 96, h = 30;
    const min = Math.min(...points), max = Math.max(...points) || 1;
    const coords = points.map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w;
      const y = h - 4 - ((p - min) / Math.max(1, max - min)) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(" ")}" />
    </svg>`;
  }

  function renderCampaignLineChart() {
    const s = D.ingestSeries;
    const w = 520, h = 195, padL = 34, padR = 16, padT = 18, padB = 26;
    const pw = w - padL - padR, ph = h - padT - padB;
    const maxVal = 200;

    function toPath(arr) {
      return arr
        .map((v, i) => {
          const x = padL + (i / (arr.length - 1)) * pw;
          const y = padT + ph - (v / maxVal) * ph;
          return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");
    }
    function toArea(arr) {
      const p = toPath(arr);
      const xEnd = padL + pw;
      const yBase = padT + ph;
      return `${p} L${xEnd},${yBase} L${padL},${yBase} Z`;
    }

    const gridYs = [0, 50, 100, 150, 200];
    const p1x = padL + (4 / 7) * pw, p1y = padT + ph - (128 / maxVal) * ph;
    const p2x = padL + (5 / 7) * pw, p2y = padT + ph - (162 / maxVal) * ph;

    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:195px;display:block">
      <defs>
        <linearGradient id="gCrit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#EF4444" stop-opacity="0.30"/><stop offset="100%" stop-color="#EF4444" stop-opacity="0"/></linearGradient>
        <linearGradient id="gPhish" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F97316" stop-opacity="0.25"/><stop offset="100%" stop-color="#F97316" stop-opacity="0"/></linearGradient>
        <linearGradient id="gBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38BDF8" stop-opacity="0.22"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></linearGradient>
      </defs>
      ${gridYs.map((gy) => {
        const y = padT + ph - (gy / maxVal) * ph;
        return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#1E293B" stroke-width="1"/>
                <text x="${padL - 6}" y="${y + 3}" text-anchor="end" fill="#64748B" font-size="9">${gy}</text>`;
      }).join("")}
      ${s.labels.map((lbl, i) => {
        const x = padL + (i / (s.labels.length - 1)) * pw;
        return `<text x="${x}" y="${h - 6}" text-anchor="middle" fill="#64748B" font-size="9">${lbl}</text>`;
      }).join("")}
      <path d="${toArea(s.baselineIngest)}" fill="url(#gBase)"/>
      <path d="${toArea(s.phishingBurst)}" fill="url(#gPhish)"/>
      <path d="${toArea(s.criticalCampaign)}" fill="url(#gCrit)"/>
      <path d="${toPath(s.baselineIngest)}" fill="none" stroke="#38BDF8" stroke-width="2"/>
      <path d="${toPath(s.phishingBurst)}" fill="none" stroke="#F97316" stroke-width="2"/>
      <path d="${toPath(s.criticalCampaign)}" fill="none" stroke="#EF4444" stroke-width="2.2"/>
      <circle cx="${p1x}" cy="${p1y}" r="4.5" fill="#EF4444" stroke="#0B0F17" stroke-width="1.5"/>
      <rect x="${p1x - 95}" y="${p1y - 34}" width="92" height="26" rx="4" fill="#182235" stroke="#EF4444" stroke-opacity="0.7"/>
      <text x="${p1x - 49}" y="${p1y - 18}" text-anchor="middle" fill="#FCA5A5" font-size="8.5" font-weight="700">APT-41 Variant</text>
      <circle cx="${p2x}" cy="${p2y}" r="4.5" fill="#F97316" stroke="#0B0F17" stroke-width="1.5"/>
      <rect x="${p2x - 10}" y="${p2y - 26}" width="106" height="24" rx="4" fill="#182235" stroke="#F97316" stroke-opacity="0.7"/>
      <text x="${p2x + 43}" y="${p2y - 11}" text-anchor="middle" fill="#FDBA74" font-size="8.5" font-weight="700">Phishing Campaign</text>
    </svg>`;
  }

  function renderDensityHistogram() {
    const bars = [12,18,14,10,9,16,24,38,44,32,29,48,62,74,58,86,94,68,54,72,64,46,35,28];
    const w = 460, h = 155, padB = 22;
    const bw = (w - 20) / bars.length;
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:155px;display:block">
      ${bars.map((v, i) => {
        const bh = (v / 100) * (h - padB - 10);
        const x = 10 + i * bw + 2;
        const y = h - padB - bh;
        const critH = bh * 0.38;
        const medH = bh * 0.32;
        const lowH = bh - critH - medH;
        return `<rect x="${x}" y="${y}" width="${Math.max(4, bw - 4)}" height="${critH}" fill="#EF4444" rx="1"/>
                <rect x="${x}" y="${y + critH}" width="${Math.max(4, bw - 4)}" height="${medH}" fill="#F97316"/>
                <rect x="${x}" y="${y + critH + medH}" width="${Math.max(4, bw - 4)}" height="${lowH}" fill="#38BDF8"/>`;
      }).join("")}
      ${["00:00", "04:00", "08:00", "12:00", "16:00", "20:00"].map((lbl, idx) =>
        `<text x="${18 + idx * 74}" y="${h - 5}" fill="#64748B" font-size="9">${lbl}</text>`
      ).join("")}
    </svg>`;
  }

  // -------------------- VIEW 1: COMMAND DECK (IMAGE 1) --------------------
  function renderDashView() {
    const t = D.tenants[state.tenant] || D.tenants.global;
    const alerts = getFilteredAlerts();

    return `
      <div class="grid-4">
        <div class="kpi-card">
          <div class="kpi-top"><span>Open Alerts</span><span class="mono">24h</span></div>
          <div class="kpi-main">
            <span class="kpi-value">${t.openAlerts}</span>
            ${renderSparkline([88, 102, 95, 118, 110, 134, t.openAlerts], "#F97316")}
          </div>
          <div class="kpi-sub">
            <span style="color:#FCA5A5;font-weight:700">${t.critical} Critical</span>
            <span style="color:#FDBA74;font-weight:700">${t.high} High</span>
            <span style="color:#FDE047;font-weight:700">${t.medium} Med</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top"><span>MTTA (Mean Time to Ack)</span><span class="gap-pill green">SLA &lt; 15m</span></div>
          <div class="kpi-main">
            <span class="kpi-value">${t.mtta}</span>
            ${renderSparkline([4.1, 3.8, 3.4, 3.0, 2.7, 2.4], "#10B981")}
          </div>
          <div class="kpi-sub"><span style="color:#6EE7B7;font-weight:700">${t.mttaDelta}</span> vs last week</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top"><span>MTTR (Mean Time to Respond)</span><span class="gap-pill green">SOAR Active</span></div>
          <div class="kpi-main">
            <span class="kpi-value">${t.mttr}</span>
            ${renderSparkline([26, 24, 22, 21, 19.5, 18.6], "#38BDF8")}
          </div>
          <div class="kpi-sub"><span style="color:#6EE7B7;font-weight:700">${t.mttrDelta}</span> vs last week</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span>Noise Reduction</span>
            <button class="btn btn-sm" id="btnDashTuning">Tuning</button>
          </div>
          <div class="kpi-main">
            <span class="kpi-value">${t.noiseReduction}</span>
            ${renderSparkline([78, 80, 83, 85, 87, 88.4], "#10B981")}
          </div>
          <div class="kpi-sub"><span>${t.fpRate} false-positive rate (Decision Log tuned)</span></div>
        </div>
      </div>

      <div class="grid-2-asym">
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">MITRE ATT&amp;CK Coverage &amp; Alerts ${state.mitreFilter ? `<span class="gap-pill blue">Filter: ${E.escapeHtml(state.mitreFilter)}</span>` : ""}</span>
            ${state.mitreFilter ? `<button class="btn btn-sm" id="btnClearMitre">Clear Filter</button>` : `<span class="mono" style="font-size:10.5px;color:var(--text-secondary)">Click any cell to filter queue</span>`}
          </div>
          <div class="mitre-grid">
            ${D.mitreTactics.map((col) => `
              <div class="mitre-col">
                <div class="mitre-tactic-hdr" title="${E.escapeHtml(col.name)}">${E.escapeHtml(col.short)}</div>
                ${col.cells.map((val) => {
                  const lvl = val === 0 ? 0 : val === 1 ? 1 : val <= 2 ? 2 : val <= 4 ? 3 : 4;
                  return `<div class="mitre-cell mitre-${lvl}" data-mitre="${E.escapeHtml(col.name)}" title="${E.escapeHtml(col.name)}: ${val} active alerts">${val || ""}</div>`;
                }).join("")}
              </div>
            `).join("")}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Active Threat Campaigns &amp; Ingest Trends</span>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm" id="btnExportCsvDash">Export CSV</button>
              <button class="btn btn-sm" id="btnOpenReportsDash">Brief</button>
            </div>
          </div>
          ${renderCampaignLineChart()}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">Live Alert Triage Queue (${alerts.length})</span>
          <div style="display:flex;gap:6px;align-items:center">
            <span class="gap-pill green">Cross-Stack SIEM + EDR + NDR + Deception</span>
            <button class="btn btn-sm" id="btnGoHunt">Open Query Studio</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="soc-table">
            <thead>
              <tr>
                <th>Alert ID</th>
                <th>Host / Asset</th>
                <th>Description</th>
                <th>Source Stack</th>
                <th>Blind-Spot / Gap</th>
                <th>Status</th>
                <th>Time (UTC)</th>
              </tr>
            </thead>
            <tbody>
              ${alerts.map((a) => `
                <tr class="${a.id === state.selectedAlertId ? "selected-row" : ""}" data-select-alert="${a.id}">
                  <td class="mono" style="color:var(--low);font-weight:700">${E.escapeHtml(a.id)}</td>
                  <td class="mono">${E.escapeHtml(a.hostShort)}${a.isolated ? ` <span class="gap-pill red">ISOLATED</span>` : ""}</td>
                  <td>${E.escapeHtml(a.ruleName)}</td>
                  <td style="color:var(--text-secondary)">${E.escapeHtml(a.sourceEngine)}</td>
                  <td>${(a.blindSpots && a.blindSpots.length) ? a.blindSpots.map((b) => `<span class="gap-pill">${E.escapeHtml(b)}</span>`).join(" ") : `<span class="gap-pill green">Full Visibility</span>`}</td>
                  <td><span class="sev-badge sev-${a.severity}">${a.severity}</span></td>
                  <td class="mono">${E.escapeHtml(a.timeShort)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // -------------------- VIEW 2: HUNT & QUERY STUDIO (IMAGE 2) --------------------
  function renderHuntView() {
    const t = D.tenants[state.tenant] || D.tenants.global;
    const res = E.runLocalQuery(state.queryInput, getFilteredAlerts());
    const presets = [
      { label: "SPL: High/Crit Stats", q: "index=security_logs severity>=HIGH | stats count by rule_name, host | limit 50" },
      { label: "KQL: Fusion Credential Dump", q: "SecurityEvent | where mitre=T1003.001 or severity>=HIGH | summarize count() by host, user" },
      { label: "YARA-L: Ransomware & C2", q: "rule detect_c2 { events: $e.severity>=HIGH condition: $e } | limit 20" },
      { label: "AQL: QRadar Lateral SSH", q: "SELECT * FROM events WHERE mitre=T1021.004" },
      { label: "ES|QL: Blind-Spot Audit", q: "FROM logs-soc-* | WHERE blind_spot=true | STATS COUNT(*) BY host" }
    ];

    return `
      <div class="query-bar">
        <span class="gap-pill blue mono">${E.escapeHtml(res.dialect)}</span>
        <input id="huntBarInput" type="text" value="${E.escapeHtml(state.queryInput)}" />
        <button class="btn btn-primary" id="btnRunQuery">Execute Query</button>
      </div>

      <div class="preset-pills">
        ${presets.map((p) => `<button class="pill-btn" data-preset-q="${E.escapeHtml(p.q)}">${E.escapeHtml(p.label)}</button>`).join("")}
      </div>

      <div class="panel" style="padding:8px 14px;flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap">
        <div>Active Alerts: <strong>${t.openAlerts}</strong> &nbsp;|&nbsp; Critical: <strong style="color:#FCA5A5">${t.critical}</strong> &nbsp;|&nbsp; MTTA: <strong>${t.mtta}</strong> &nbsp;|&nbsp; MTTR: <strong>${t.mttr}</strong> &nbsp;|&nbsp; Sensor Health: <strong style="color:#6EE7B7">${t.sensorHealth}</strong></div>
        <span class="mono" style="font-size:11px;color:var(--text-secondary)">Results: ${res.rows.length} matched events (0ms local engine)</span>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Query Studio (SPL / KQL / YARA-L / AQL / ES|QL)</span>
            <button class="btn btn-sm" id="btnSaveSearch">Save Search</button>
          </div>
          <textarea id="huntTextarea" class="query-textarea">${E.escapeHtml(state.queryInput)}</textarea>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-secondary)">
            <span>Supports Splunk CIM, Sentinel KQL, SecOps UDM/YARA-L, QRadar AQL, Elastic ES|QL &amp; Wazuh FIM</span>
            <button class="btn btn-sm btn-primary" id="btnRunQueryBox">Run</button>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Alert Density &amp; Volume (Last 24h)</span>
            <span class="gap-pill green">180d Hot Retention Active</span>
          </div>
          ${renderDensityHistogram()}
        </div>
      </div>

      ${res.mode === "stats" && res.stats ? `
        <div class="panel">
          <div class="panel-header"><span class="panel-title">Aggregated Stats (${E.escapeHtml(res.dialect)})</span></div>
          <div class="table-wrap">
            <table class="soc-table">
              <thead><tr>${res.fields.map((f) => `<th>${E.escapeHtml(f)}</th>`).join("")}<th>Max Severity</th><th>Count</th></tr></thead>
              <tbody>
                ${res.stats.map((r) => `
                  <tr>${r.keys.map((k) => `<td class="mono">${E.escapeHtml(k)}</td>`).join("")}
                  <td><span class="sev-badge sev-${r.maxSev}">${r.maxSev}</span></td>
                  <td class="mono"><strong>${r.count}</strong></td></tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : ""}

      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">Alert Triage Results</span>
          <button class="btn btn-sm" id="btnExportHuntCsv">Export CSV</button>
        </div>
        <div class="table-wrap">
          <table class="soc-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Timestamp (UTC)</th>
                <th>Rule Name</th>
                <th>Host / Asset</th>
                <th>Target User</th>
                <th>Source IP</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${res.rows.map((a) => `
                <tr class="${a.id === state.selectedAlertId ? "selected-row" : ""}" data-select-alert="${a.id}">
                  <td><span class="sev-badge sev-${a.severity}">${a.severity}</span></td>
                  <td class="mono">${E.escapeHtml(a.timestamp)}</td>
                  <td>${E.escapeHtml(a.ruleName)}</td>
                  <td class="mono">${E.escapeHtml(a.host)}</td>
                  <td class="mono">${E.escapeHtml(a.user)}</td>
                  <td class="mono">${E.escapeHtml(a.srcIp)}</td>
                  <td><span class="gap-pill blue">${E.escapeHtml(a.status)}</span></td>
                  <td><button class="btn btn-sm" data-select-alert="${a.id}">Investigate</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // -------------------- VIEW 3: ATTACK STORYLINE & EDR/XDR (IMAGE 3) --------------------
  function renderStorylineView() {
    const inc = D.storylineIncident;
    const nodes = [
      { id: "n_host", x: 75, y: 155, label: "HR-WS-042", sub: "10.0.4.12 (Initial Access)", color: "#EF4444" },
      { id: "n_exp", x: 195, y: 78, label: "explorer.exe", sub: "PID 1920", color: "#38BDF8" },
      { id: "n_cmd", x: 300, y: 135, label: "cmd.exe", sub: "PID 2940", color: "#F97316" },
      { id: "n_ps", x: 420, y: 205, label: "powershell.exe", sub: "Encoded Script", color: "#EF4444" },
      { id: "n_mimi", x: 565, y: 195, label: "mimikatz.exe", sub: "Lateral / Cred Dump", color: "#EF4444" },
      { id: "n_dc", x: 645, y: 78, label: "DC01-PROD", sub: "10.0.1.5 (Kerberoast)", color: "#EF4444" },
      { id: "n_c2", x: 770, y: 135, label: "198.51.100.42", sub: "C2 Server (Active)", color: "#F97316" },
      { id: "n_usr", x: 685, y: 265, label: "jsmith", sub: "Domain Admin Compromised", color: "#EF4444" }
    ];
    const pb = state.playbooks[0];

    return `
      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">Attack Storyline Graph — ${E.escapeHtml(inc.id)}: ${E.escapeHtml(inc.title)}</span>
          <div style="display:flex;gap:6px">
            <span class="sev-badge sev-CRITICAL">${inc.cvss}</span>
            <span class="gap-pill blue">Click any node to inspect</span>
          </div>
        </div>
        <div class="storyline-canvas-wrap">
          <svg class="storyline-svg" viewBox="0 0 860 315">
            <!-- Edges -->
            <path d="M115,155 C150,155 155,78 195,78" fill="none" stroke="#EF4444" stroke-width="2"/>
            <path d="M235,78 C265,78 270,135 300,135" fill="none" stroke="#38BDF8" stroke-width="2"/>
            <path d="M115,165 C220,255 320,245 385,208" fill="none" stroke="#7DD3FC" stroke-width="1.8"/>
            <path d="M335,142 C370,150 385,195 420,205" fill="none" stroke="#38BDF8" stroke-width="2"/>
            <path d="M460,205 L530,195" fill="none" stroke="#38BDF8" stroke-width="2"/>
            <path d="M330,118 C430,45 540,55 615,78" fill="none" stroke="#EF4444" stroke-width="2" class="edge-dash-anim"/>
            <path d="M455,195 C520,130 565,110 615,85" fill="none" stroke="#38BDF8" stroke-width="1.8"/>
            <path d="M595,188 C655,165 690,145 735,135" fill="none" stroke="#F97316" stroke-width="2.2" class="edge-dash-anim"/>
            <path d="M595,212 C630,235 650,255 670,260" fill="none" stroke="#EF4444" stroke-width="1.8"/>

            <!-- Edge Labels -->
            <rect x="260" y="216" width="118" height="20" rx="10" fill="#182235" stroke="#38BDF8" stroke-opacity="0.5"/>
            <text x="319" y="229" text-anchor="middle" fill="#93C5FD" font-size="9.5" font-weight="600">Credential Dumping</text>

            <rect x="462" y="102" width="142" height="24" rx="5" fill="#2A1215" stroke="#EF4444" stroke-opacity="0.7"/>
            <text x="533" y="117" text-anchor="middle" fill="#FCA5A5" font-size="9" font-weight="700">Kerberoasting / Ticket Extract</text>

            <text x="688" y="176" text-anchor="middle" fill="#FDBA74" font-size="9" font-weight="700">Active Beaconing</text>

            <!-- Nodes -->
            ${nodes.map((n) => {
              const sel = state.selectedStoryNode === n.id;
              return `<g class="story-node" data-story-node="${n.id}" transform="translate(${n.x},${n.y})">
                <rect x="-34" y="-22" width="68" height="44" rx="8" fill="${sel ? "#1E2D4A" : "#121826"}" stroke="${n.color}" stroke-width="${sel ? 2.6 : 1.5}"/>
                <text x="0" y="-2" text-anchor="middle" fill="#F8FAFC" font-size="10" font-weight="700">${E.escapeHtml(n.label)}</text>
                <text x="0" y="12" text-anchor="middle" fill="#94A3B8" font-size="8">${E.escapeHtml(n.sub.slice(0, 20))}</text>
              </g>`;
            }).join("")}
          </svg>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">Chronological Timeline (Click step to focus)</span>
          <span class="mono" style="font-size:11px;color:var(--low)">${E.escapeHtml(inc.timeline[state.selectedTimelineIdx]?.detail || "")}</span>
        </div>
        <div class="timeline-strip">
          ${inc.timeline.map((step, idx) => `
            <div class="timeline-step ${idx === state.selectedTimelineIdx ? "active" : ""}" data-timeline-idx="${idx}">
              <div class="mono" style="font-weight:700;color:var(--low);font-size:12px">${E.escapeHtml(step.time)}</div>
              <div style="font-size:11.5px;margin-top:3px;color:var(--text-primary)">${E.escapeHtml(step.title)}</div>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">Mini SOAR Playbook Flow (${E.escapeHtml(pb.name)})</span>
          <button class="btn btn-sm btn-primary" id="btnExecStoryPlaybook">Execute Playbook</button>
        </div>
        <div class="playbook-flow">
          ${pb.steps.map((st, idx) => `
            ${idx > 0 ? `<div class="pb-arrow">→</div>` : ""}
            <div class="pb-node ${st.color}">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:var(--text-secondary)">${E.escapeHtml(st.role)}</div>
              <div style="font-weight:700;font-size:12.5px">${E.escapeHtml(st.title)}</div>
              <div style="font-size:11px;color:var(--text-secondary)">${E.escapeHtml(st.sub)}</div>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><span class="panel-title">EDR / XDR Stack Coverage &amp; Retention Reality Check</span></div>
        <div class="table-wrap">
          <table class="soc-table">
            <thead><tr><th>EDR / XDR Tool</th><th>Strengths</th><th>OS Coverage</th><th>Default Retention vs 180d CERT-In</th></tr></thead>
            <tbody>
              <tr><td><strong>CrowdStrike Falcon</strong></td><td>Low footprint, best-in-class attribution</td><td>Windows / macOS / Linux strong</td><td>7d–30d standard (HJ extends to 180d)</td></tr>
              <tr><td><strong>Microsoft Defender XDR</strong></td><td>M365 E5 cost-efficiency, Windows identity sync</td><td>Windows strong; Linux/macOS weaker</td><td>30d Advanced Hunting (180d portal only)</td></tr>
              <tr><td><strong>SentinelOne Singularity</strong></td><td>On-agent offline detection + Storyline timelines</td><td>Strong mixed-OS</td><td>14d Complete / 90d Commercial (Gap covered by HJ)</td></tr>
              <tr><td><strong>Palo Alto Cortex XDR</strong></td><td>Correlates endpoint + network + cloud telemetry</td><td>Multi-platform + XDR</td><td>30d–90d base; third-party depth varies</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // -------------------- VIEW 4: CASES & SOAR (KANBAN + PLAYBOOK CANVAS) --------------------
  function renderCasesView() {
    const stages = ["New", "Triaging", "Approval Pending", "Contained", "Closed"];
    return `
      <div class="subtabs">
        <button class="subtab ${state.casesTab === "kanban" ? "active" : ""}" data-cases-tab="kanban">Kanban Case Queue &amp; Decision Log</button>
        <button class="subtab ${state.casesTab === "playbooks" ? "active" : ""}" data-cases-tab="playbooks">SOAR Playbooks &amp; Drift Monitor</button>
        <button class="btn btn-sm btn-primary" style="margin-left:auto" id="btnNewCase">+ New Case</button>
      </div>

      ${state.casesTab === "kanban" ? `
        <div class="kanban-board" style="grid-template-columns:repeat(5,minmax(0,1fr))">
          ${stages.map((st) => {
            const items = state.cases.filter((c) => c.stage === st);
            return `
              <div class="kanban-col">
                <div style="display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:11.5px;border-bottom:1px solid var(--border);padding-bottom:6px">
                  <span>${st}</span><span class="gap-pill blue">${items.length}</span>
                </div>
                ${items.map((c) => `
                  <div class="kanban-card">
                    <div style="display:flex;justify-content:space-between;align-items:center">
                      <span class="mono" style="font-size:11px;color:var(--low);font-weight:700">${E.escapeHtml(c.id)}</span>
                      <span class="sev-badge sev-${c.severity}">${c.severity}</span>
                    </div>
                    <div style="font-size:12px;font-weight:600">${E.escapeHtml(c.title)}</div>
                    <div style="font-size:11px;color:var(--text-secondary)">Owner: ${E.escapeHtml(c.owner)}</div>
                    <div style="font-size:10.5px;color:#93C5FD;background:var(--bg-code);padding:5px;border-radius:4px">
                      <strong>Hypothesis:</strong> ${E.escapeHtml(c.hypothesis)}
                    </div>
                    ${c.decisionReason ? `<span class="gap-pill green">Decision: ${E.escapeHtml(c.decisionReason)}</span>` : ""}
                    <div style="display:flex;gap:4px;flex-wrap:wrap">
                      ${st !== "Closed" ? `<button class="btn btn-sm btn-ok" data-close-case="${c.id}">Close (Decision)</button>` : ""}
                      ${st === "Approval Pending" ? `<button class="btn btn-sm btn-primary" data-approve-case="${c.id}">Approve Gate</button>` : ""}
                      ${st === "New" ? `<button class="btn btn-sm" data-move-case="${c.id}|Triaging">Start Triage</button>` : ""}
                    </div>
                  </div>
                `).join("")}
              </div>
            `;
          }).join("")}
        </div>
      ` : `
        <div style="display:flex;flex-direction:column;gap:12px">
          ${state.playbooks.map((pb) => `
            <div class="panel">
              <div class="panel-header">
                <div>
                  <span class="mono" style="color:var(--low);font-weight:700">${E.escapeHtml(pb.id)}</span>
                  <strong style="margin-left:8px">${E.escapeHtml(pb.name)}</strong>
                  <span style="margin-left:8px;font-size:11px;color:var(--text-secondary)">(${E.escapeHtml(pb.engine)})</span>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                  <span class="gap-pill ${pb.driftWarning ? "red" : "green"}">${E.escapeHtml(pb.schemaHealth)}</span>
                  <button class="btn btn-sm btn-primary" data-run-pb="${pb.id}">Run Playbook (${pb.runs24h} runs)</button>
                </div>
              </div>
              <div class="playbook-flow">
                ${pb.steps.map((s, idx) => `
                  ${idx > 0 ? `<div class="pb-arrow">→</div>` : ""}
                  <div class="pb-node ${s.color}">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:var(--text-secondary)">${E.escapeHtml(s.role)}</div>
                    <div style="font-weight:700">${E.escapeHtml(s.title)}</div>
                    <div style="font-size:11px;color:var(--text-secondary)">${E.escapeHtml(s.sub)}</div>
                  </div>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      `}
    `;
  }

  // -------------------- VIEW 5: NDR & WIRESHARK PACKET FORENSICS --------------------
  function renderNdrView() {
    const pkt = state.packets.find((p) => p.no === state.selectedPacketNo) || state.packets[0];
    return `
      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">NDR &amp; Wireshark-Style Packet Forensics (Zeek · Suricata · Security Onion · Corelight)</span>
          <div style="display:flex;gap:8px">
            <button class="btn btn-sm btn-primary" id="btnExportPcap">Download Real .PCAP</button>
            <button class="btn btn-sm" id="btnExportNdjson">Export Zeek NDJSON</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="soc-table">
            <thead><tr><th>No.</th><th>Time</th><th>Source IP</th><th>Destination IP</th><th>Protocol</th><th>Len</th><th>EDR Process Context</th><th>Info</th></tr></thead>
            <tbody>
              ${state.packets.map((p) => `
                <tr class="${p.no === pkt.no ? "selected-row" : ""}" data-select-pkt="${p.no}">
                  <td class="mono">${p.no}</td>
                  <td class="mono">${E.escapeHtml(p.time)}</td>
                  <td class="mono">${E.escapeHtml(p.src)}</td>
                  <td class="mono">${E.escapeHtml(p.dst)}</td>
                  <td><span class="gap-pill ${p.encryptedBlindSpot ? "" : "blue"}">${E.escapeHtml(p.proto)}</span></td>
                  <td class="mono">${p.len}</td>
                  <td class="mono" style="font-size:11px">${E.escapeHtml(p.edrPid)}</td>
                  <td>${E.escapeHtml(p.info)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Packet Tree Dissection (Frame #${pkt.no})</span>
            ${pkt.encryptedBlindSpot ? `<span class="gap-pill">Encrypted Traffic Blind Spot</span>` : `<span class="gap-pill green">Cleartext / Metadata Parsed</span>`}
          </div>
          <div class="code-block" style="white-space:pre-wrap">${pkt.tree.map((line) => `▸ ${E.escapeHtml(line)}`).join("\n")}</div>
        </div>

        <div class="panel">
          <div class="panel-header"><span class="panel-title">Hex + ASCII Stream Dump</span></div>
          <div class="hex-pane">${pkt.hex.map((h) => E.escapeHtml(h)).join("<br>")}</div>
        </div>
      </div>
    `;
  }

  // -------------------- VIEW 6: THREAT INTEL & VULN MGMT --------------------
  function renderTiVmView() {
    const visibleIocs = state.hideStaleIocs
      ? state.iocs.filter((i) => i.ageDays <= state.iocDecayMaxDays)
      : state.iocs;

    return `
      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">OpenCTI / MISP Threat Intelligence Feed &amp; Automated IOC Decay</span>
          <div style="display:flex;gap:8px;align-items:center">
            <label style="font-size:11.5px;display:flex;align-items:center;gap:5px">
              <input type="checkbox" id="chkHideStaleIoc" ${state.hideStaleIocs ? "checked" : ""}/>
              Auto-Expire Stale IOCs (&gt; ${state.iocDecayMaxDays}d)
            </label>
            <button class="btn btn-sm btn-primary" id="btnExportStix">Export STIX 2.1</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="soc-table">
            <thead><tr><th>Indicator</th><th>Type</th><th>Threat Actor</th><th>Confidence</th><th>Age</th><th>MITRE</th><th>Status</th></tr></thead>
            <tbody>
              ${visibleIocs.map((i) => `
                <tr>
                  <td class="mono" style="color:var(--low)">${E.escapeHtml(i.indicator)}</td>
                  <td>${E.escapeHtml(i.type)}</td>
                  <td>${E.escapeHtml(i.actor)}</td>
                  <td><strong>${i.confidence}/100</strong></td>
                  <td class="mono">${i.ageDays}d</td>
                  <td class="mono">${E.escapeHtml(i.mitre)}</td>
                  <td><span class="gap-pill ${i.status.includes("Stale") ? "" : "green"}">${E.escapeHtml(i.status)}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">Vulnerability Management (Tenable Nessus · Qualys · OpenVAS)</span>
          <span class="gap-pill">Point-in-Time Scan Blind Spots Flagged</span>
        </div>
        <div class="table-wrap">
          <table class="soc-table">
            <thead><tr><th>CVE ID</th><th>Vulnerability</th><th>CVSS</th><th>Asset</th><th>Scanner</th><th>Patch Age</th><th>Scan Blind Spot</th><th>Remediation</th></tr></thead>
            <tbody>
              ${state.vulnerabilities.map((v) => `
                <tr>
                  <td class="mono" style="color:#FCA5A5;font-weight:700">${E.escapeHtml(v.cve)}</td>
                  <td>${E.escapeHtml(v.title)}</td>
                  <td><span class="sev-badge ${v.cvss >= 9 ? "sev-CRITICAL" : "sev-HIGH"}">${v.cvss}</span></td>
                  <td class="mono">${E.escapeHtml(v.asset)}</td>
                  <td>${E.escapeHtml(v.scanner)}</td>
                  <td class="mono">${v.patchAgeDays}d</td>
                  <td><span class="gap-pill ${v.blindSpot.includes("None") ? "green" : ""}">${E.escapeHtml(v.blindSpot)}</span></td>
                  <td>${E.escapeHtml(v.remediation)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // -------------------- VIEW 7: ASSETS, DECEPTION, BAS & GAPS --------------------
  function renderAssetsGapsView() {
    return `
      <div class="subtabs">
        <button class="subtab ${state.assetsTab === "cmdb" ? "active" : ""}" data-assets-tab="cmdb">CMDB Asset Criticality &amp; Blind Spots</button>
        <button class="subtab ${state.assetsTab === "deception" ? "active" : ""}" data-assets-tab="deception">Deception &amp; Honeypot Decoys</button>
        <button class="subtab ${state.assetsTab === "bas" ? "active" : ""}" data-assets-tab="bas">Breach &amp; Attack Simulation (BAS)</button>
        <button class="subtab ${state.assetsTab === "matrix" ? "active" : ""}" data-assets-tab="matrix">Cross-Stack SOC Gap Matrix</button>
      </div>

      ${state.assetsTab === "cmdb" ? `
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Asset Criticality / CMDB Sync &amp; Agent Coverage</span>
            <button class="btn btn-sm btn-primary" id="btnSyncCmdb">Force CMDB Sync</button>
          </div>
          <div class="table-wrap">
            <table class="soc-table">
              <thead><tr><th>Hostname</th><th>IP</th><th>OS</th><th>Criticality</th><th>EDR Agent</th><th>CMDB Sync</th><th>Explicit Gaps</th></tr></thead>
              <tbody>
                ${state.assets.map((a) => `
                  <tr>
                    <td class="mono" style="font-weight:700">${E.escapeHtml(a.hostname)}</td>
                    <td class="mono">${E.escapeHtml(a.ip)}</td>
                    <td>${E.escapeHtml(a.os)}</td>
                    <td><span class="gap-pill ${a.criticality.includes("Tier-0") ? "red" : "blue"}">${E.escapeHtml(a.criticality)}</span></td>
                    <td>${E.escapeHtml(a.edr)}</td>
                    <td><span class="gap-pill ${a.cmdb.includes("Stale") ? "" : "green"}">${E.escapeHtml(a.cmdb)}</span></td>
                    <td>${a.gaps.length ? a.gaps.map((g) => `<span class="gap-pill red">${E.escapeHtml(g)}</span>`).join(" ") : `<span class="gap-pill green">Covered</span>`}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : state.assetsTab === "deception" ? `
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Internal Lateral Movement Deception &amp; Honeypot Decoys</span>
            <span class="gap-pill green">Early-Warning Tripwires Active</span>
          </div>
          <div class="table-wrap">
            <table class="soc-table">
              <thead><tr><th>Decoy ID</th><th>Name</th><th>IP</th><th>Lure / Canary</th><th>24h Hits</th><th>Last Trigger</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${state.honeypots.map((h) => `
                  <tr>
                    <td class="mono">${E.escapeHtml(h.id)}</td>
                    <td class="mono" style="color:var(--low)">${E.escapeHtml(h.name)}</td>
                    <td class="mono">${E.escapeHtml(h.ip)}</td>
                    <td>${E.escapeHtml(h.lure)}</td>
                    <td class="mono"><strong>${h.hits24h}</strong></td>
                    <td class="mono">${E.escapeHtml(h.lastTrigger)}</td>
                    <td><span class="sev-badge ${h.status === "TRIGGERED" ? "sev-CRITICAL" : "sev-OK"}">${h.status}</span></td>
                    <td><button class="btn btn-sm btn-warn" data-trip-decoy="${h.id}">Test Tripwire</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : state.assetsTab === "bas" ? `
        <div class="panel">
          <div class="panel-header">
            <span class="panel-title">Breach &amp; Attack Simulation (BAS) — Deterministic Rule Verification</span>
            <button class="btn btn-sm btn-primary" id="btnRunAllBas">Run All BAS Tests</button>
          </div>
          <div class="table-wrap">
            <table class="soc-table">
              <thead><tr><th>ID</th><th>MITRE</th><th>Simulated Technique</th><th>Target Stack</th><th>Last Run</th><th>Result</th><th>Notes</th><th>Test</th></tr></thead>
              <tbody>
                ${state.basSimulations.map((b) => `
                  <tr>
                    <td class="mono">${E.escapeHtml(b.id)}</td>
                    <td class="mono" style="color:var(--low)">${E.escapeHtml(b.mitre)}</td>
                    <td><strong>${E.escapeHtml(b.name)}</strong></td>
                    <td>${E.escapeHtml(b.engines)}</td>
                    <td class="mono">${E.escapeHtml(b.lastRun)}</td>
                    <td><span class="sev-badge ${b.fired ? "sev-OK" : "sev-CRITICAL"}">${b.fired ? `FIRED (${b.latencySec}s)` : "MISSED / UNTESTED"}</span></td>
                    <td>${E.escapeHtml(b.note)}</td>
                    <td><button class="btn btn-sm" data-run-bas="${b.id}">Simulate</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : `
        <div class="panel">
          <div class="panel-header"><span class="panel-title">Cross-Stack SOC Summary: 5 Pillars, Layouts, Reporting &amp; Gaps Covered by HJ</span></div>
          <div class="table-wrap">
            <table class="soc-table">
              <thead><tr><th>Category</th><th>Tools &amp; Key Features</th><th>Main Real-World Gap</th><th>How HJ Covers It</th></tr></thead>
              <tbody>
                ${D.stackMatrix.map((m) => `
                  <tr>
                    <td><strong>${E.escapeHtml(m.category)}</strong></td>
                    <td style="font-size:11.5px">${E.escapeHtml(m.tools)}</td>
                    <td style="color:#FDBA74;font-size:11.5px">${E.escapeHtml(m.mainGap)}</td>
                    <td style="color:#6EE7B7;font-size:11.5px">${E.escapeHtml(m.coveredBy)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `}
    `;
  }

  // -------------------- VIEW 8: REPORTS (IMAGE 4 LIGHT MODE + EXPORTS) --------------------
  function renderReportsView() {
    const t = D.tenants[state.tenant] || D.tenants.global;
    const execHtml = `
      <div class="report-sheet" id="execReportSheet">
        <div class="rs-header">
          <div style="display:flex;align-items:center;gap:10px">
            <svg viewBox="0 0 40 44" width="32" height="36"><polygon points="20,2 38,11 38,31 20,42 2,31 2,11" fill="#0F172A"/><text x="20" y="26.5" text-anchor="middle" fill="#fff" font-weight="800" font-size="14">HJ</text></svg>
            <div>
              <div style="font-weight:800;font-size:15px">HJ SOC PLATFORM</div>
              <div style="font-size:10px;color:#475569">UNIFIED SECURITY OPERATIONS</div>
            </div>
          </div>
          <div style="text-align:right">
            <div style="font-weight:800;font-size:12px">HJ SOC PLATFORM | EXECUTIVE SECURITY BRIEF</div>
            <div style="font-size:11px;color:#475569">Tenant: ${E.escapeHtml(t.name)} | Confidential</div>
          </div>
        </div>

        <div>
          <div style="font-size:17px;font-weight:800;color:#0F172A">EXECUTIVE SECURITY BRIEF</div>
          <div style="font-size:11px;color:#475569">Prepared for: Executive Leadership &amp; CISO Board (ISO 27001 / PCI-DSS / GDPR / CERT-In)</div>
        </div>

        <div class="rs-kpis">
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">Risk Index</div><div style="font-size:18px;font-weight:800">${t.riskIndex} / 10</div><div style="font-size:10px;color:#059669;font-weight:700">Low-Med</div></div>
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">Critical Alerts</div><div style="font-size:18px;font-weight:800">${t.critical}</div><div style="font-size:10px;color:#059669;font-weight:700">-22% MoM</div></div>
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">MTTA</div><div style="font-size:18px;font-weight:800">${t.mtta}</div><div style="font-size:10px;color:#475569">SLA: &lt; 15m</div></div>
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">MTTR</div><div style="font-size:18px;font-weight:800">${t.mttr}</div><div style="font-size:10px;color:#059669;font-weight:700">${t.mttrDelta}</div></div>
        </div>

        <div style="display:grid;grid-template-columns:1.1fr 1fr;gap:12px">
          <div>
            <div style="font-size:11px;font-weight:800;margin-bottom:6px">TOP MITRE ATT&amp;CK TACTICS</div>
            ${[
              ["T1566 Phishing", 38],
              ["T1059 Command & Scripting", 24],
              ["T1078 Valid Accounts", 18],
              ["T1021 Remote Services", 11]
            ].map(([name, pct]) => `
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:5px;font-size:10.5px">
                <span style="width:130px">${name}</span>
                <div style="flex:1;background:#E2E8F0;height:8px;border-radius:4px"><div style="width:${pct * 2}%;background:#0F172A;height:100%;border-radius:4px"></div></div>
                <strong>${pct}%</strong>
              </div>
            `).join("")}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:center">
            <div class="rs-kpi-box">
              <div style="font-size:10px;font-weight:700">MTTA Compliance</div>
              <div style="font-size:18px;font-weight:800;color:#059669;margin:6px 0">98.4%</div>
              <div style="font-size:9.5px;color:#475569">(Target &gt; 95%)</div>
            </div>
            <div class="rs-kpi-box">
              <div style="font-size:10px;font-weight:700">MTTR Compliance</div>
              <div style="font-size:18px;font-weight:800;color:#059669;margin:6px 0">96.1%</div>
              <div style="font-size:9.5px;color:#475569">(Target &gt; 90%)</div>
            </div>
          </div>
        </div>

        <div>
          <div style="font-size:11px;font-weight:800;margin-bottom:4px">GAP COVERAGE SUMMARY</div>
          <table class="rs-table">
            <thead><tr><th>Coverage Area</th><th>Current Status</th><th>Priority</th></tr></thead>
            <tbody>
              <tr><td>EDR Missing on Agentless OT / DMZ (10.0.4.19)</td><td>NDR + Deception Mitigating</td><td><strong>High Attention</strong></td></tr>
              <tr><td>TLS 1.3 Inspection Blind Spots</td><td>JA3/JA4 + EDR PID Correlated</td><td>Remediated</td></tr>
              <tr><td>Stale CMDB Synchronization</td><td>Auto-Sync Enabled</td><td>In Progress</td></tr>
            </tbody>
          </table>
        </div>

        <div class="rs-footer">
          <span>CONFIDENTIAL | HJ SECURITY OPERATIONS CENTER | Page 1 of 2</span>
          <span>Created by HJ</span>
        </div>
      </div>
    `;

    const handoverHtml = `
      <div class="report-sheet" id="handoverReportSheet">
        <div class="rs-header">
          <div style="display:flex;align-items:center;gap:10px">
            <svg viewBox="0 0 40 44" width="32" height="36"><polygon points="20,2 38,11 38,31 20,42 2,31 2,11" fill="#0F172A"/><text x="20" y="26.5" text-anchor="middle" fill="#fff" font-weight="800" font-size="14">HJ</text></svg>
            <div>
              <div style="font-weight:800;font-size:15px">HJ SOC PLATFORM</div>
              <div style="font-size:10px;color:#475569">SHIFT HANDOVER RECORD</div>
            </div>
          </div>
          <div style="text-align:right">
            <div style="font-weight:800;font-size:12px">HJ SOC PLATFORM | SHIFT HANDOVER REPORT</div>
            <div style="font-size:11px;color:#475569">Shift: Alpha to Bravo | Analyst: ${E.escapeHtml(state.analystName)}</div>
          </div>
        </div>

        <div>
          <div style="font-size:17px;font-weight:800;color:#0F172A">SHIFT HANDOVER DOCUMENT</div>
          <div style="font-size:11px;color:#475569">Lead Analyst: ${E.escapeHtml(state.analystName)} | Structured Hypothesis &amp; Decision Log</div>
        </div>

        <div class="rs-kpis">
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">Alerts Handled</div><div style="font-size:18px;font-weight:800">412</div></div>
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">Active Incidents</div><div style="font-size:18px;font-weight:800">${state.cases.filter((c) => c.stage !== "Closed").length}</div></div>
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">Escalated</div><div style="font-size:18px;font-weight:800">${state.alerts.filter((a) => a.status === "Escalated").length}</div></div>
          <div class="rs-kpi-box"><div style="font-size:10px;color:#64748B">FPs Tuned</div><div style="font-size:18px;font-weight:800">37</div></div>
        </div>

        <div>
          <div style="font-size:11px;font-weight:800;margin-bottom:4px">CRITICAL ONGOING INCIDENTS &amp; HYPOTHESES</div>
          <table class="rs-table">
            <thead><tr><th>Incident ID</th><th>Details / Analyst Hypothesis</th><th>Stage</th></tr></thead>
            <tbody>
              ${state.cases.slice(0, 3).map((c) => `
                <tr><td><strong>${E.escapeHtml(c.id)}</strong></td><td>${E.escapeHtml(c.title)}<br><span style="color:#475569">${E.escapeHtml(c.hypothesis)}</span></td><td><strong>${E.escapeHtml(c.stage)}</strong></td></tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <div>
          <div style="font-size:11px;font-weight:800;margin-bottom:4px">HANDOVER CHECKLIST &amp; NEXT ACTIONS (Interactive)</div>
          <div style="display:flex;flex-direction:column;gap:5px;font-size:11.5px">
            ${state.handoverChecklist.map((item, idx) => `
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
                <input type="checkbox" data-handover-chk="${idx}" ${item.done ? "checked" : ""}/>
                <span style="${item.done ? "text-decoration:line-through;color:#64748B" : ""}">${E.escapeHtml(item.text)}</span>
              </label>
            `).join("")}
          </div>
        </div>

        <div style="font-size:11px;background:#F8FAFC;border:1px solid #CBD5E1;padding:8px;border-radius:6px">
          <strong>GAP &amp; SENSOR HEALTH STATUS:</strong> SIEM Ingestion: ${E.escapeHtml(t.ingestEps)} &nbsp;|&nbsp; Hot Retention: ${t.hotRetentionDays}d (CERT-In OK) &nbsp;|&nbsp; Honeypots: ${state.honeypots.filter((h) => h.status === "TRIGGERED").length} Triggered
        </div>

        <div class="rs-footer">
          <span>INTERNAL ONLY | HJ SECURITY OPERATIONS CENTER | Page 2 of 2</span>
          <span>Created by HJ</span>
        </div>
      </div>
    `;

    return `
      <div class="panel no-print" style="flex-direction:row;justify-content:space-between;align-items:center;flex-wrap:wrap">
        <div>
          <strong>Reporting &amp; DFIR Export Center</strong> — All exports include <span class="mono">creator: "HJ"</span> metadata &amp; subtle <span class="mono">HJ</span> watermark.
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <button class="btn btn-primary" id="btnPrintPdf">Print / Export PDF</button>
          <button class="btn" id="btnExportHtmlBrief">Download HTML Brief</button>
          <button class="btn" id="btnExportDfir">Export DFIR Evidence Pack (SHA-256)</button>
          <button class="btn" id="btnExportCsvAll">Export Alerts CSV</button>
        </div>
      </div>
      <div class="report-sheets-grid">${execHtml}${handoverHtml}</div>
    `;
  }

  // -------------------- VIEW 9: ADMIN & RETENTION COST CALCULATOR --------------------
  function renderSettingsView() {
    return `
      <div class="grid-2">
        <div class="panel">
          <div class="panel-header"><span class="panel-title">Platform Identity, Watermark &amp; Offline Guarantee</span></div>
          <div style="display:flex;flex-direction:column;gap:10px">
            <label>Analyst Display Name:
              <input id="setAnalystInput" class="input-control" style="width:100%;margin-top:4px" value="${E.escapeHtml(state.analystName)}" />
            </label>
            <label>Canvas HJ Watermark Opacity (${state.watermarkOpacity}):
              <input id="setWatermarkRange" type="range" min="0.02" max="0.08" step="0.01" value="${state.watermarkOpacity}" style="width:100%;margin-top:4px" />
            </label>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-primary" id="btnSaveSettings">Save Preferences</button>
              <button class="btn btn-danger" id="btnResetDemo">Reset Demo Dataset</button>
            </div>
            <div class="code-block">ENGINE_MODE: DETERMINISTIC_LOCAL_RULES
EXTERNAL_AI_API: DISABLED (0 API keys, 0 outbound calls)
COMPLIANCE_PRESETS: ISO 27001, PCI-DSS, GDPR, CERT-In 180-Day</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header"><span class="panel-title">SIEM Ingest, Retention &amp; Cost Trap Benchmarks</span></div>
          <div class="table-wrap">
            <table class="soc-table">
              <thead><tr><th>SIEM Vendor</th><th>Pricing Model</th><th>Default Hot</th><th>Notes / Traps</th></tr></thead>
              <tbody>
                ${D.siemRetentionBenchmarks.map((b) => `
                  <tr>
                    <td><strong>${E.escapeHtml(b.vendor)}</strong></td>
                    <td>${E.escapeHtml(b.model)}</td>
                    <td class="mono"><span class="gap-pill ${b.defaultHotDays < 180 ? "" : "green"}">${b.defaultHotDays}d</span></td>
                    <td style="font-size:11px;color:var(--text-secondary)">${E.escapeHtml(b.note)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------- RIGHT INSPECTOR DRAWER --------------------
  function renderInspector() {
    const a = getSelectedAlert();
    const el = document.getElementById("rightInspector");
    if (!a) {
      el.innerHTML = `<div class="inspector-body">Select an alert to inspect.</div>`;
      return;
    }

    el.innerHTML = `
      <div class="inspector-header">
        <div>
          <div style="font-size:11px;color:var(--low);font-weight:700" class="mono">INSPECTOR: ${E.escapeHtml(a.id)}</div>
          <div style="font-size:12px;font-weight:700;margin-top:2px">${E.escapeHtml(a.ruleName)}</div>
        </div>
        <span class="sev-badge sev-${a.severity}">${a.severity}</span>
      </div>

      <div class="inspector-body">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <span class="gap-pill blue">${E.escapeHtml(a.mitreId)} (${E.escapeHtml(a.mitreTactic)})</span>
          <span class="gap-pill ${a.status === "Closed" ? "green" : ""}">Status: ${E.escapeHtml(a.status)}</span>
          ${a.isolated ? `<span class="gap-pill red">HOST ISOLATED</span>` : ""}
          ${a.decisionReason ? `<span class="gap-pill green">Decision: ${E.escapeHtml(a.decisionReason)}</span>` : ""}
        </div>

        <div>
          <div class="panel-title" style="margin-bottom:5px">Process Tree Preview</div>
          <div class="proc-tree">
            ${a.processTree.map((p) => {
              const col = p.risk === "crit" ? "#EF4444" : p.risk === "high" ? "#F97316" : p.risk === "warn" ? "#EAB308" : "#10B981";
              return `<div class="proc-node" style="padding-left:${p.level * 12}px">
                <span class="proc-badge" style="background:${col}"></span>
                <span style="color:#E2E8F0;font-weight:600">${E.escapeHtml(p.name)}</span>
                <span style="color:#64748B;font-size:10px">(PID ${p.pid})</span>
              </div>`;
            }).join("")}
          </div>
        </div>

        <div>
          <div class="panel-title" style="margin-bottom:5px">Local IOC Enrichment</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px">
            <div style="background:var(--bg-elevated);padding:6px 8px;border-radius:6px;border:1px solid var(--border)">
              <div style="color:var(--text-muted)">Hash Verdict</div>
              <div style="color:#FCA5A5;font-weight:600">${E.escapeHtml(a.ioc.hashVerdict)}</div>
            </div>
            <div style="background:var(--bg-elevated);padding:6px 8px;border-radius:6px;border:1px solid var(--border)">
              <div style="color:var(--text-muted)">IP / Threat Intel</div>
              <div style="color:#7DD3FC;font-weight:600">${E.escapeHtml(a.ioc.ipVerdict)}</div>
            </div>
            <div style="background:var(--bg-elevated);padding:6px 8px;border-radius:6px;border:1px solid var(--border)">
              <div style="color:var(--text-muted)">Asset Role</div>
              <div>${E.escapeHtml(a.ioc.hostRole)}</div>
            </div>
            <div style="background:var(--bg-elevated);padding:6px 8px;border-radius:6px;border:1px solid var(--border)">
              <div style="color:var(--text-muted)">Privilege</div>
              <div>${E.escapeHtml(a.ioc.userPriv)}</div>
            </div>
          </div>
        </div>

        ${(a.blindSpots && a.blindSpots.length) ? `
          <div style="background:rgba(249,115,22,0.1);border:1px solid rgba(249,115,22,0.4);border-radius:7px;padding:8px">
            <div style="font-size:10.5px;font-weight:700;color:#FDBA74;margin-bottom:4px">GAP &amp; BLIND-SPOT DETECTOR</div>
            ${a.blindSpots.map((g) => `<div style="font-size:11px;color:#FED7AA">⚠ ${E.escapeHtml(g)}</div>`).join("")}
          </div>
        ` : ""}

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
            <span class="panel-title">Raw JSON Payload</span>
            <button class="btn btn-sm" id="btnCopyJson">Copy JSON</button>
          </div>
          <div class="code-block">${E.escapeHtml(JSON.stringify(a.rawJson, null, 2))}</div>
        </div>

        <div>
          <div class="panel-title" style="margin-bottom:5px">Analyst Notes (Shift Handover Context)</div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:6px">
            ${(a.notes || []).map((n) => `<div style="background:var(--bg-elevated);border:1px solid var(--border);padding:6px 8px;border-radius:6px;font-size:11.5px">${E.escapeHtml(n)}</div>`).join("")}
          </div>
          <div style="display:flex;gap:5px">
            <input id="inspNoteInput" class="input-control" style="flex:1" placeholder="Add hypothesis / triage note..." />
            <button class="btn btn-sm btn-primary" id="btnAddNote">Add</button>
          </div>
        </div>
      </div>

      <div class="inspector-footer">
        <button class="btn btn-danger" id="btnInspIsolate">${a.isolated ? "Release Host" : "Isolate Host"}</button>
        <button class="btn btn-primary" id="btnInspPlaybook">Trigger Playbook</button>
        <button class="btn btn-warn" id="btnInspEscalate">Escalate / Case</button>
        <button class="btn" id="btnInspDismiss">Dismiss (Reason)</button>
      </div>
    `;
  }

  // -------------------- MODALS (DECISION LOG, APPROVAL, NEW CASE) --------------------
  function openModal(html) {
    document.getElementById("modalCard").innerHTML = html;
    document.getElementById("modalBackdrop").classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modalBackdrop").classList.add("hidden");
  }

  function openDecisionModal(targetType, targetId) {
    openModal(`
      <div style="font-size:15px;font-weight:800">Mandatory Closure Decision Log (${E.escapeHtml(targetId)})</div>
      <div style="font-size:12px;color:var(--text-secondary)">Select a structured disposition reason for Shift Handover &amp; compliance audit:</div>
      <select id="decReasonSelect" class="select-control">
        <option value="True Positive">True Positive — Threat Confirmed &amp; Contained</option>
        <option value="Benign Admin">Benign Admin — Authorized IT / Maintenance Activity</option>
        <option value="Needs Tuning">Needs Tuning — False Positive / Rule Threshold Adjustment</option>
      </select>
      <textarea id="decNoteInput" class="query-textarea" style="min-height:70px" placeholder="Hypothesis checked / justification for next shift..."></textarea>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button class="btn" id="btnModalCancel">Cancel</button>
        <button class="btn btn-primary" id="btnModalConfirmDecision">Confirm &amp; Close</button>
      </div>
    `);
    document.getElementById("btnModalCancel").onclick = closeModal;
    document.getElementById("btnModalConfirmDecision").onclick = () => {
      const reason = document.getElementById("decReasonSelect").value;
      const note = document.getElementById("decNoteInput").value.trim();
      if (targetType === "alert") {
        const al = state.alerts.find((x) => x.id === targetId);
        if (al) {
          al.status = "Closed";
          al.decisionReason = reason;
          if (note) al.notes.push(`${state.analystName} [${reason}]: ${note}`);
        }
      } else {
        const cs = state.cases.find((x) => x.id === targetId);
        if (cs) {
          cs.stage = "Closed";
          cs.decisionReason = reason;
          if (note) cs.hypothesis += ` | Closed (${reason}): ${note}`;
        }
      }
      saveState();
      closeModal();
      renderAll();
      toast(`${targetId} closed with Decision Log: ${reason}`, "ok");
    };
  }

  // -------------------- MASTER RENDER & EVENT BINDING --------------------
  function renderWorkspace() {
    const ws = document.getElementById("workspace");
    if (state.view === "dash") ws.innerHTML = renderDashView();
    else if (state.view === "hunt") ws.innerHTML = renderHuntView();
    else if (state.view === "storyline") ws.innerHTML = renderStorylineView();
    else if (state.view === "cases") ws.innerHTML = renderCasesView();
    else if (state.view === "ndr") ws.innerHTML = renderNdrView();
    else if (state.view === "tivm") ws.innerHTML = renderTiVmView();
    else if (state.view === "assets") ws.innerHTML = renderAssetsGapsView();
    else if (state.view === "reports") ws.innerHTML = renderReportsView();
    else if (state.view === "settings") ws.innerHTML = renderSettingsView();

    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === state.view);
    });
  }

  function renderAll() {
    updateFooterAndHeader();
    renderWorkspace();
    renderInspector();
    bindDynamicEvents();
  }

  function bindDynamicEvents() {
    document.querySelectorAll("[data-select-alert]").forEach((el) => {
      el.onclick = () => {
        state.selectedAlertId = el.dataset.selectAlert;
        state.inspectorOpen = true;
        saveState();
        renderAll();
      };
    });

    document.querySelectorAll("[data-mitre]").forEach((el) => {
      el.onclick = () => {
        state.mitreFilter = state.mitreFilter === el.dataset.mitre ? "" : el.dataset.mitre;
        saveState();
        renderAll();
      };
    });

    const btnClearMitre = document.getElementById("btnClearMitre");
    if (btnClearMitre) btnClearMitre.onclick = () => { state.mitreFilter = ""; saveState(); renderAll(); };

    const btnDashTuning = document.getElementById("btnDashTuning");
    if (btnDashTuning) btnDashTuning.onclick = () => { state.view = "assets"; state.assetsTab = "bas"; saveState(); renderAll(); };

    const btnGoHunt = document.getElementById("btnGoHunt");
    if (btnGoHunt) btnGoHunt.onclick = () => { state.view = "hunt"; saveState(); renderAll(); };

    const btnOpenReportsDash = document.getElementById("btnOpenReportsDash");
    if (btnOpenReportsDash) btnOpenReportsDash.onclick = () => { state.view = "reports"; saveState(); renderAll(); };

    const btnExportCsvDash = document.getElementById("btnExportCsvDash");
    if (btnExportCsvDash) btnExportCsvDash.onclick = () => { E.exportAlertsCSV(getFilteredAlerts()); toast("Exported Alerts CSV (creator: HJ)", "ok"); };

    // Hunt Query Studio
    const runQ = (srcId) => {
      const inp = document.getElementById(srcId);
      if (inp) { state.queryInput = inp.value; saveState(); renderAll(); toast("Local deterministic query executed", "ok"); }
    };
    const btnRunQ = document.getElementById("btnRunQuery");
    if (btnRunQ) btnRunQ.onclick = () => runQ("huntBarInput");
    const btnRunQBox = document.getElementById("btnRunQueryBox");
    if (btnRunQBox) btnRunQBox.onclick = () => runQ("huntTextarea");
    const btnSaveSearch = document.getElementById("btnSaveSearch");
    if (btnSaveSearch) btnSaveSearch.onclick = () => { E.saveFile("HJ-Saved-Search.txt", state.queryInput, "text/plain"); toast("Saved search exported", "ok"); };
    const btnExportHuntCsv = document.getElementById("btnExportHuntCsv");
    if (btnExportHuntCsv) btnExportHuntCsv.onclick = () => { E.exportAlertsCSV(E.runLocalQuery(state.queryInput, getFilteredAlerts()).rows); toast("Exported Query Results CSV", "ok"); };

    document.querySelectorAll("[data-preset-q]").forEach((b) => {
      b.onclick = () => { state.queryInput = b.dataset.presetQ; saveState(); renderAll(); };
    });

    // Storyline
    document.querySelectorAll("[data-timeline-idx]").forEach((el) => {
      el.onclick = () => { state.selectedTimelineIdx = Number(el.dataset.timelineIdx); saveState(); renderAll(); };
    });
    document.querySelectorAll("[data-story-node]").forEach((el) => {
      el.onclick = () => { state.selectedStoryNode = el.dataset.storyNode; saveState(); renderAll(); toast(`Focused storyline node: ${el.dataset.storyNode}`); };
    });
    const btnExecStoryPlaybook = document.getElementById("btnExecStoryPlaybook");
    if (btnExecStoryPlaybook) btnExecStoryPlaybook.onclick = () => {
      toast("Playbook PB-01 triggered: Enriched IOCs & awaiting L2 Approval Gate", "warn");
      state.view = "cases"; state.casesTab = "playbooks"; saveState(); renderAll();
    };

    // Cases & SOAR
    document.querySelectorAll("[data-cases-tab]").forEach((b) => {
      b.onclick = () => { state.casesTab = b.dataset.casesTab; saveState(); renderAll(); };
    });
    document.querySelectorAll("[data-close-case]").forEach((b) => {
      b.onclick = () => openDecisionModal("case", b.dataset.closeCase);
    });
    document.querySelectorAll("[data-approve-case]").forEach((b) => {
      b.onclick = () => {
        const c = state.cases.find((x) => x.id === b.dataset.approveCase);
        if (c) { c.stage = "Contained"; c.timeline.push("Approved by L2 — Host isolated & C2 sinkholed"); }
        saveState(); renderAll(); toast(`Approval Gate passed for ${b.dataset.approveCase}`, "ok");
      };
    });
    document.querySelectorAll("[data-move-case]").forEach((b) => {
      b.onclick = () => {
        const [id, st] = b.dataset.moveCase.split("|");
        const c = state.cases.find((x) => x.id === id);
        if (c) { c.stage = st; c.owner = state.analystName; }
        saveState(); renderAll();
      };
    });
    document.querySelectorAll("[data-run-pb]").forEach((b) => {
      b.onclick = () => {
        const pb = state.playbooks.find((x) => x.id === b.dataset.runPb);
        if (pb) pb.runs24h += 1;
        saveState(); renderAll(); toast(`Executed ${b.dataset.runPb} (${pb?.driftWarning ? "Schema Drift Warning!" : "Success"})`, pb?.driftWarning ? "warn" : "ok");
      };
    });
    const btnNewCase = document.getElementById("btnNewCase");
    if (btnNewCase) btnNewCase.onclick = () => {
      const id = `INC-2026-${886 + state.cases.length}`;
      state.cases.unshift({
        id,
        title: "Analyst Escalated Investigation",
        severity: "HIGH",
        stage: "New",
        owner: state.analystName,
        slaMinutesLeft: 30,
        observables: [getSelectedAlert().hostShort, getSelectedAlert().srcIp],
        playbook: "PB-01",
        hypothesis: "Created manually from Command Deck triage.",
        decisionReason: "",
        timeline: ["Created by " + state.analystName]
      });
      saveState(); renderAll(); toast(`Created ${id}`, "ok");
    };

    // NDR & PCAP
    document.querySelectorAll("[data-select-pkt]").forEach((el) => {
      el.onclick = () => { state.selectedPacketNo = Number(el.dataset.selectPkt); saveState(); renderAll(); };
    });
    const btnExportPcap = document.getElementById("btnExportPcap");
    if (btnExportPcap) btnExportPcap.onclick = () => { E.exportRealPCAP(state.packets); toast("Exported binary Wireshark .pcap file", "ok"); };
    const btnExportNdjson = document.getElementById("btnExportNdjson");
    if (btnExportNdjson) btnExportNdjson.onclick = () => {
      const nd = state.packets.map((p) => JSON.stringify({ creator: "HJ", ...p })).join("\n");
      E.saveFile("HJ-Zeek-Suricata.ndjson", nd, "application/x-ndjson");
      toast("Exported Zeek/Suricata NDJSON", "ok");
    };

    // TI / VM
    const chkHideStaleIoc = document.getElementById("chkHideStaleIoc");
    if (chkHideStaleIoc) chkHideStaleIoc.onchange = (e) => { state.hideStaleIocs = e.target.checked; saveState(); renderAll(); };
    const btnExportStix = document.getElementById("btnExportStix");
    if (btnExportStix) btnExportStix.onclick = () => { E.exportSTIXFeed(state.iocs); toast("Exported STIX 2.1 IOC Bundle", "ok"); };

    // Assets / Deception / BAS
    document.querySelectorAll("[data-assets-tab]").forEach((b) => {
      b.onclick = () => { state.assetsTab = b.dataset.assetsTab; saveState(); renderAll(); };
    });
    const btnSyncCmdb = document.getElementById("btnSyncCmdb");
    if (btnSyncCmdb) btnSyncCmdb.onclick = () => {
      state.assets.forEach((a) => { a.cmdb = "Synced (Just now)"; a.gaps = a.gaps.filter((g) => g !== "Stale CMDB"); });
      saveState(); renderAll(); toast("CMDB Asset Criticality synced across all hosts", "ok");
    };
    document.querySelectorAll("[data-trip-decoy]").forEach((b) => {
      b.onclick = () => {
        const dec = state.honeypots.find((h) => h.id === b.dataset.tripDecoy);
        if (dec) { dec.hits24h += 1; dec.status = "TRIGGERED"; dec.lastTrigger = new Date().toISOString().slice(11, 19) + " UTC (BAS Test)"; }
        saveState(); renderAll(); toast(`Deception tripwire ${b.dataset.tripDecoy} fired!`, "crit");
      };
    });
    document.querySelectorAll("[data-run-bas]").forEach((b) => {
      b.onclick = () => {
        const sim = state.basSimulations.find((x) => x.id === b.dataset.runBas);
        if (sim) { sim.fired = true; sim.lastRun = "Just now"; sim.latencySec = 3; sim.note = "Verified firing cleanly"; }
        saveState(); renderAll(); toast(`BAS Simulation ${b.dataset.runBas} verified rule detection!`, "ok");
      };
    });
    const btnRunAllBas = document.getElementById("btnRunAllBas");
    if (btnRunAllBas) btnRunAllBas.onclick = () => {
      state.basSimulations.forEach((sim) => { sim.fired = true; sim.lastRun = "Just now"; sim.latencySec = sim.latencySec || 4; });
      saveState(); renderAll(); toast("All 5 BAS Purple-Team rules validated!", "ok");
    };

    // Reports
    document.querySelectorAll("[data-handover-chk]").forEach((c) => {
      c.onchange = (e) => {
        state.handoverChecklist[Number(c.dataset.handoverChk)].done = e.target.checked;
        saveState(); renderAll();
      };
    });
    const btnPrintPdf = document.getElementById("btnPrintPdf");
    if (btnPrintPdf) btnPrintPdf.onclick = () => E.printOrSavePDF();
    const btnExportHtmlBrief = document.getElementById("btnExportHtmlBrief");
    if (btnExportHtmlBrief) btnExportHtmlBrief.onclick = () => {
      const s1 = document.getElementById("execReportSheet")?.outerHTML || "";
      const s2 = document.getElementById("handoverReportSheet")?.outerHTML || "";
      E.exportReportHTML(s1 + s2, "HJ-SOC-Executive-and-Handover-Report");
      toast("Exported watermarked HTML report", "ok");
    };
    const btnExportDfir = document.getElementById("btnExportDfir");
    if (btnExportDfir) btnExportDfir.onclick = () => { E.exportDFIRBundle(state); toast("Exported SHA-256 signed DFIR Evidence Pack", "ok"); };
    const btnExportCsvAll = document.getElementById("btnExportCsvAll");
    if (btnExportCsvAll) btnExportCsvAll.onclick = () => { E.exportAlertsCSV(state.alerts); toast("Exported Alerts CSV", "ok"); };

    // Settings
    const btnSaveSettings = document.getElementById("btnSaveSettings");
    if (btnSaveSettings) btnSaveSettings.onclick = () => {
      state.analystName = document.getElementById("setAnalystInput").value.trim() || "H. Sharma";
      state.watermarkOpacity = parseFloat(document.getElementById("setWatermarkRange").value) || 0.04;
      saveState(); renderAll(); toast("Settings saved locally", "ok");
    };
    const btnResetDemo = document.getElementById("btnResetDemo");
    if (btnResetDemo) btnResetDemo.onclick = () => {
      localStorage.removeItem(STORAGE_KEY);
      state = loadState();
      renderAll();
      toast("Demo telemetry reset to factory defaults", "warn");
    };

    // Inspector Actions
    const a = getSelectedAlert();
    const btnAddNote = document.getElementById("btnAddNote");
    if (btnAddNote && a) btnAddNote.onclick = () => {
      const inp = document.getElementById("inspNoteInput");
      if (inp && inp.value.trim()) {
        a.notes.push(`${state.analystName}: ${inp.value.trim()}`);
        saveState(); renderAll(); toast("Analyst note saved for Shift Handover", "ok");
      }
    };
    const btnInspIsolate = document.getElementById("btnInspIsolate");
    if (btnInspIsolate && a) btnInspIsolate.onclick = () => {
      a.isolated = !a.isolated;
      a.status = a.isolated ? "Contained" : "Triage";
      a.notes.push(`${state.analystName}: Host ${a.hostShort} ${a.isolated ? "ISOLATED via EDR" : "un-isolated"}`);
      saveState(); renderAll(); toast(`Host ${a.hostShort} ${a.isolated ? "ISOLATED" : "released"}`, a.isolated ? "crit" : "ok");
    };
    const btnInspPlaybook = document.getElementById("btnInspPlaybook");
    if (btnInspPlaybook && a) btnInspPlaybook.onclick = () => {
      a.notes.push(`${state.analystName}: Triggered SOAR enrichment playbook`);
      saveState(); renderAll(); toast(`SOAR Playbook executed for ${a.id}`, "ok");
    };
    const btnInspEscalate = document.getElementById("btnInspEscalate");
    if (btnInspEscalate && a) btnInspEscalate.onclick = () => {
      a.status = "Escalated";
      saveState(); renderAll(); toast(`${a.id} escalated to Tier 3 / Case Room`, "warn");
    };
    const btnInspDismiss = document.getElementById("btnInspDismiss");
    if (btnInspDismiss && a) btnInspDismiss.onclick = () => openDecisionModal("alert", a.id);
    const btnCopyJson = document.getElementById("btnCopyJson");
    if (btnCopyJson && a) btnCopyJson.onclick = () => {
      const txt = JSON.stringify(a.rawJson, null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => toast("Raw JSON copied to clipboard", "ok")).catch(() => toast("Copy unavailable in this context", "warn"));
      }
    };
  }

  // -------------------- STATIC SHELL LISTENERS --------------------
  function initShell() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.view = btn.dataset.view;
        saveState();
        renderAll();
      });
    });

    document.getElementById("tenantSelect").value = state.tenant;
    document.getElementById("tenantSelect").addEventListener("change", (e) => {
      state.tenant = e.target.value;
      saveState();
      renderAll();
      toast(`Switched tenant to ${D.tenants[state.tenant].name}`);
    });

    document.getElementById("timeRangeSelect").value = state.timeRange;
    document.getElementById("timeRangeSelect").addEventListener("change", (e) => {
      state.timeRange = e.target.value;
      saveState();
      renderAll();
    });

    const searchInp = document.getElementById("globalSearchInput");
    searchInp.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderWorkspace();
      bindDynamicEvents();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInp.focus();
      } else if (e.key === "Escape") {
        closeModal();
      } else if (e.key === "?" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        document.getElementById("btnQuickHelp").click();
      }
    });

    document.getElementById("btnQuickHelp").addEventListener("click", () => {
      openModal(`
        <div style="font-size:15px;font-weight:800">HJ COMMAND DECK v4.2 PRO — Quick Usage Guide</div>
        <div style="font-size:12px;color:var(--text-secondary);display:flex;flex-direction:column;gap:7px">
          <div>• <strong>/</strong> — Jump to Global Search (alerts, IOCs, CVEs, MITRE IDs, IPs)</div>
          <div>• <strong>Esc</strong> — Close active modal &nbsp;|&nbsp; <strong>?</strong> — Open this Quick Guide</div>
          <div>• <strong>Dash:</strong> Click any MITRE ATT&amp;CK cell to filter alerts; click any row to inspect Process Tree, IOCs &amp; Raw JSON.</div>
          <div>• <strong>Hunt:</strong> Run deterministic <code>SPL</code>, <code>KQL</code>, <code>YARA-L</code>, <code>AQL</code>, or <code>ES|QL</code> queries locally with 0 API calls.</div>
          <div>• <strong>Storyline &amp; Cases:</strong> Inspect interactive attack paths, approve SOAR gates, and log mandatory closure decisions.</div>
          <div>• <strong>NDR/PCAP &amp; Assets/Gaps:</strong> Export real Wireshark <code>.pcap</code>, test Deception decoys, and run BAS rule simulations.</div>
          <div>• <strong>Reports:</strong> Export watermarked PDF, HTML Brief, CSV, STIX 2.1, or SHA-256 DFIR Evidence Pack.</div>
        </div>
        <div style="display:flex;justify-content:flex-end"><button class="btn btn-primary" id="btnCloseHelp">Got It</button></div>
      `);
      document.getElementById("btnCloseHelp").onclick = closeModal;
    });

    document.getElementById("btnToggleInspector").addEventListener("click", () => {
      state.inspectorOpen = !state.inspectorOpen;
      saveState();
      updateFooterAndHeader();
    });

    document.getElementById("btnGapQuick").addEventListener("click", () => {
      state.view = "assets";
      state.assetsTab = "matrix";
      saveState();
      renderAll();
    });

    document.getElementById("btnAlertBell").addEventListener("click", () => {
      const crits = state.alerts.filter((x) => x.severity === "CRITICAL" && x.status !== "Closed");
      openModal(`
        <div style="font-size:15px;font-weight:800">Active Critical Alerts &amp; Deception Triggers</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${crits.map((c) => `
            <div style="background:var(--bg-elevated);padding:8px 10px;border-radius:6px;border:1px solid var(--border)">
              <strong class="mono" style="color:#FCA5A5">${E.escapeHtml(c.id)}</strong> — ${E.escapeHtml(c.ruleName)}
              <div style="font-size:11px;color:var(--text-secondary)">Host: ${E.escapeHtml(c.host)} | ${E.escapeHtml(c.timestamp)}</div>
            </div>
          `).join("")}
        </div>
        <div style="display:flex;justify-content:flex-end"><button class="btn btn-primary" id="btnCloseBell">Close</button></div>
      `);
      document.getElementById("btnCloseBell").onclick = closeModal;
    });

    document.getElementById("btnSimulatePulse").addEventListener("click", () => {
      const id = `HJ-2026-${843 + state.alerts.length}`;
      const now = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
      state.alerts.unshift({
        id,
        tenant: state.tenant,
        severity: "HIGH",
        timestamp: now,
        timeShort: now.slice(11, 19),
        ruleName: "Simulated Canary Credential Spray Detected (Local Pulse)",
        category: "Deception / SIEM",
        sourceEngine: "HJ Deception + Wazuh",
        host: "DMZ-CANARY-01",
        hostShort: "DMZ-CANARY-01",
        user: "svc_probe",
        srcIp: "10.10.99.71",
        dstIp: "10.0.4.250",
        mitreTactic: "Lateral Movement",
        mitreId: "T1021",
        status: "New",
        isolated: false,
        blindSpots: ["No EDR Agent"],
        decisionReason: "",
        ioc: { hash: "N/A", hashVerdict: "Network Probe", ipVerdict: "Internal Decoy Hit", hostRole: "Honeypot", userPriv: "Service Account" },
        processTree: [{ name: "honeypot-listener", pid: 4410, level: 0, risk: "crit", cmd: "Canary token triggered" }],
        rawJson: { alert_id: id, mode: "OFFLINE_SIMULATION", creator: "HJ" },
        notes: ["Generated locally with zero external API calls."]
      });
      state.selectedAlertId = id;
      saveState();
      renderAll();
      toast(`Simulated deterministic alert ${id}`, "warn");
    });

    document.getElementById("modalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "modalBackdrop") closeModal();
    });

    // Live UTC Clock
    function tickUtc() {
      const now = new Date();
      document.getElementById("utcClock").textContent = "Current UTC: " + now.toISOString().slice(11, 19);
    }
    tickUtc();
    setInterval(tickUtc, 1000);
  }

  initShell();
  renderAll();
})();
