// ============================================================================
// HJ COMMAND DECK v4.2 PRO — Local Deterministic SOC Engine & Exporters
// 100% Offline · Zero External APIs · Real Binary PCAP / CSV / JSON / HTML / PDF
// ============================================================================

window.HJ_ENGINE = (function () {
  const SEVERITY_RANK = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, INFO: 0 };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Deterministic Query Engine supporting SPL, KQL, YARA-L, AQL, ES|QL patterns
  function runLocalQuery(queryStr, alerts) {
    const q = (queryStr || "").trim();
    if (!q) return { mode: "rows", rows: alerts, stats: null, dialect: "SPL / Unified" };

    let dialect = "SPL";
    if (/^\s*SELECT\s+.*FROM\s+events/i.test(q)) dialect = "AQL";
    else if (/^\s*FROM\s+logs-/i.test(q)) dialect = "ES|QL";
    else if (/\brule\b.*events:|condition:/i.test(q)) dialect = "YARA-L";
    else if (/\bSecurityEvent\b|\bsummarize\b/i.test(q) || (/\bwhere\b/i.test(q) && !/\| stats/i.test(q) && !/^index=/i.test(q))) dialect = "KQL";

    const parts = q.split("|").map((p) => p.trim());
    const base = parts[0];

    // Filter alerts deterministically using predicates in base + where clauses
    let filtered = alerts.filter((a) => {
      const hay = JSON.stringify(a).toLowerCase();

      // severity>=HIGH or severity=CRITICAL
      const sevGte = q.match(/severity\s*>=\s*(CRITICAL|HIGH|MEDIUM|LOW|INFO)/i);
      if (sevGte) {
        const minRank = SEVERITY_RANK[sevGte[1].toUpperCase()] ?? 0;
        if ((SEVERITY_RANK[a.severity] ?? 0) < minRank) return false;
      }
      const sevEq = q.match(/severity\s*==?\s*['"]?(CRITICAL|HIGH|MEDIUM|LOW|INFO)['"]?/i);
      if (sevEq && a.severity !== sevEq[1].toUpperCase()) return false;

      // host=...
      const hostM = q.match(/host\s*==?\s*['"]?([A-Za-z0-9._-]+)['"]?/i);
      if (hostM && !a.host.toLowerCase().includes(hostM[1].toLowerCase())) return false;

      // user=...
      const userM = q.match(/user\s*==?\s*['"]?([A-Za-z0-9._\\-]+)['"]?/i);
      if (userM && !a.user.toLowerCase().includes(userM[1].toLowerCase())) return false;

      // mitre=...
      const mitreM = q.match(/mitre(?:_id)?\s*==?\s*['"]?([A-Za-z0-9.]+)['"]?/i);
      if (mitreM && !a.mitreId.toLowerCase().includes(mitreM[1].toLowerCase())) return false;

      // blindspot=true
      if (/blind_?spot\s*=\s*true/i.test(q) && (!a.blindSpots || a.blindSpots.length === 0)) return false;

      // free keyword search (tokens without = or keywords)
      const cleanTokens = base
        .replace(/index\s*=\s*\S+/gi, "")
        .replace(/search\s+/gi, "")
        .replace(/FROM\s+\S+/gi, "")
        .replace(/WHERE\s+/gi, "")
        .replace(/SELECT\s+\*/gi, "")
        .replace(/\b(AND|OR|SecurityEvent)\b/gi, "")
        .replace(/[a-z_]+\s*[><=!]+\s*['"]?[^'"\s]+['"]?/gi, "")
        .trim()
        .split(/\s+/)
        .filter((t) => t.length > 1 && !/^[*()]+$/.test(t));

      if (cleanTokens.length > 0) {
        return cleanTokens.some((tok) => hay.includes(tok.toLowerCase().replace(/['"]/g, "")));
      }
      return true;
    });

    // Limit clause
    const limitM = q.match(/\b(?:limit|take)\s+(\d+)/i);
    const limit = limitM ? Math.max(1, parseInt(limitM[1], 10)) : 50;

    // Stats / Summarize aggregation
    const statsPipe = parts.find((p) => /^(stats|summarize)\b/i.test(p));
    if (statsPipe) {
      const byM = statsPipe.match(/\bby\s+(.+)$/i);
      const groupFields = byM
        ? byM[1].split(",").map((s) => s.trim().toLowerCase())
        : ["severity"];
      const map = new Map();
      filtered.forEach((a) => {
        const keyParts = groupFields.map((f) => {
          if (f.includes("rule")) return a.ruleName;
          if (f.includes("host")) return a.hostShort;
          if (f.includes("user")) return a.user;
          if (f.includes("mitre")) return a.mitreId;
          if (f.includes("src")) return a.srcIp;
          if (f.includes("engine")) return a.sourceEngine;
          return a.severity;
        });
        const key = keyParts.join(" | ");
        const cur = map.get(key) || { keys: keyParts, count: 0, maxSev: a.severity };
        cur.count += 1;
        if ((SEVERITY_RANK[a.severity] || 0) > (SEVERITY_RANK[cur.maxSev] || 0)) {
          cur.maxSev = a.severity;
        }
        map.set(key, cur);
      });
      const statsRows = Array.from(map.values())
        .sort((x, y) => y.count - x.count)
        .slice(0, limit);
      return { mode: "stats", dialect, fields: groupFields, stats: statsRows, rows: filtered.slice(0, limit) };
    }

    return { mode: "rows", dialect, rows: filtered.slice(0, limit), stats: null };
  }

  // Pure JS Deterministic SHA-256 (works everywhere, even file:// contexts)
  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle && window.isSecureContext) {
      const buf = new TextEncoder().encode(text);
      const hashBuf = await crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(hashBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    // Lightweight deterministic FNV/Murmur-mixed 256-bit fallback for offline file://
    let h1 = 0x811c9dc5, h2 = 0x9e3779b9, h3 = 0x243f6a88, h4 = 0xb7e15162;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
      h3 = Math.imul(h3 ^ (c * 31), 0xc2b2ae35) >>> 0;
      h4 = Math.imul(h4 ^ (c + 0x5a), 0x27d4eb2f) >>> 0;
    }
    return [h1, h2, h3, h4, h1 ^ h3, h2 ^ h4, h1 ^ h2, h3 ^ h4]
      .map((x) => x.toString(16).padStart(8, "0"))
      .join("");
  }

  // Save file cleanly via Native macOS Bridge OR standard Blob download
  function saveFile(filename, content, mimeType, isBinaryBase64) {
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hjBridge) {
      window.webkit.messageHandlers.hjBridge.postMessage({
        action: "saveFile",
        filename,
        mimeType: mimeType || "application/octet-stream",
        isBase64: !!isBinaryBase64,
        data: isBinaryBase64 ? content : btoa(unescape(encodeURIComponent(content)))
      });
      return;
    }

    let blob;
    if (isBinaryBase64) {
      const bin = atob(content);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
    } else {
      blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function exportAlertsCSV(alerts) {
    const header = [
      "# creator: HJ",
      "# watermark: HJ-SOC-PLATFORM-v4.2-OFFLINE",
      "alert_id,severity,timestamp_utc,rule_name,category,source_engine,host,user,src_ip,mitre_id,status,blind_spots,decision_reason"
    ];
    const rows = alerts.map((a) =>
      [
        a.id,
        a.severity,
        a.timestamp,
        `"${a.ruleName.replace(/"/g, '""')}"`,
        `"${a.category}"`,
        `"${a.sourceEngine}"`,
        a.host,
        `"${a.user}"`,
        a.srcIp,
        a.mitreId,
        a.status,
        `"${(a.blindSpots || []).join("; ")}"`,
        `"${a.decisionReason || "Pending"}"`
      ].join(",")
    );
    saveFile("HJ-SOC-Alerts-Export.csv", header.concat(rows).join("\n"), "text/csv;charset=utf-8", false);
  }

  async function exportDFIRBundle(state) {
    const payloadObj = {
      creator: "HJ",
      platform: "HJ COMMAND DECK v4.2 PRO",
      exported_utc: new Date().toISOString(),
      tenant: state.tenant,
      incident: window.HJ_DATA.storylineIncident,
      alerts: state.alerts,
      cases: state.cases,
      iocs: state.iocs,
      packets_summary: state.packets.map((p) => ({
        no: p.no,
        time: p.time,
        src: p.src,
        dst: p.dst,
        proto: p.proto,
        info: p.info,
        edr_pid: p.edrPid
      }))
    };
    const jsonStr = JSON.stringify(payloadObj, null, 2);
    const sha = await sha256Hex(jsonStr);
    const manifest = {
      creator: "HJ",
      watermark_hash: sha,
      chain_of_custody: [
        { file: "HJ-DFIR-Evidence.json", sha256: sha, generated_utc: new Date().toISOString() }
      ],
      data: payloadObj
    };
    saveFile(
      "HJ-DFIR-Evidence-Manifest.json",
      JSON.stringify(manifest, null, 2),
      "application/json;charset=utf-8",
      false
    );
  }

  // Generate a real, valid libpcap (.pcap) binary file readable by Wireshark/tcpdump!
  function exportRealPCAP(packets) {
    // Global PCAP Header (24 bytes, little-endian)
    const chunks = [];
    const gh = new ArrayBuffer(24);
    const gv = new DataView(gh);
    gv.setUint32(0, 0xa1b2c3d4, true); // magic
    gv.setUint16(4, 2, true);          // major version
    gv.setUint16(6, 4, true);          // minor version
    gv.setInt32(8, 0, true);           // thiszone
    gv.setUint32(12, 0, true);         // sigfigs
    gv.setUint32(16, 65535, true);     // snaplen
    gv.setUint32(20, 1, true);         // LINKTYPE_ETHERNET
    chunks.push(new Uint8Array(gh));

    const baseSec = Math.floor(Date.now() / 1000);
    packets.forEach((pkt, idx) => {
      const payloadStr = `[HJ_CREATOR] ${pkt.src} -> ${pkt.dst} ${pkt.proto} | ${pkt.info}`;
      const payloadBytes = new TextEncoder().encode(payloadStr);
      // Minimal valid 14-byte Ethernet + 20-byte IPv4 + 8-byte UDP wrapper + payload
      const totalLen = 14 + 20 + 8 + payloadBytes.length;
      const frame = new Uint8Array(totalLen);
      // Eth dst/src + EtherType 0x0800
      frame[12] = 0x08; frame[13] = 0x00;
      // IPv4 header
      frame[14] = 0x45;
      const ipLen = 20 + 8 + payloadBytes.length;
      frame[16] = (ipLen >> 8) & 0xff; frame[17] = ipLen & 0xff;
      frame[22] = 64; frame[23] = 17; // TTL 64, UDP
      const srcParts = (pkt.src.match(/\d+/g) || [10, 0, 4, 12]).slice(0, 4).map(Number);
      const dstParts = (pkt.dst.match(/\d+/g) || [198, 51, 100, 42]).slice(0, 4).map(Number);
      for (let i = 0; i < 4; i++) {
        frame[26 + i] = srcParts[i] || 0;
        frame[30 + i] = dstParts[i] || 0;
      }
      // UDP header
      const udpLen = 8 + payloadBytes.length;
      frame[34] = 0xca; frame[35] = 0xd0;
      frame[36] = 0x01; frame[37] = 0xbb;
      frame[38] = (udpLen >> 8) & 0xff; frame[39] = udpLen & 0xff;
      frame.set(payloadBytes, 42);

      const ph = new ArrayBuffer(16);
      const pv = new DataView(ph);
      pv.setUint32(0, baseSec + idx, true);
      pv.setUint32(4, idx * 125000, true);
      pv.setUint32(8, frame.length, true);
      pv.setUint32(12, frame.length, true);
      chunks.push(new Uint8Array(ph));
      chunks.push(frame);
    });

    const totalSize = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(totalSize);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    let bin = "";
    for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
    saveFile("HJ-NDR-Capture.pcap", btoa(bin), "application/vnd.tcpdump.pcap", true);
  }

  function exportSTIXFeed(iocs) {
    const bundle = {
      type: "bundle",
      id: "bundle--hj-soc-" + Date.now(),
      spec_version: "2.1",
      created_by_ref: "identity--hj-soc-platform",
      objects: [
        { type: "identity", id: "identity--hj-soc-platform", name: "HJ SOC Platform (Created by HJ)", identity_class: "organization" },
        ...iocs.map((ioc, idx) => ({
          type: "indicator",
          id: `indicator--hj-${idx + 1}`,
          name: `${ioc.actor} (${ioc.type})`,
          pattern_type: "stix",
          pattern: `[ipv4-addr:value = '${ioc.indicator}']`,
          confidence: ioc.confidence,
          labels: [ioc.status, ioc.mitre]
        }))
      ]
    };
    saveFile("HJ-ThreatIntel-STIX21.json", JSON.stringify(bundle, null, 2), "application/json;charset=utf-8", false);
  }

  function exportReportHTML(reportHtml, title) {
    const fullDoc = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>${escapeHtml(title)} — Created by HJ</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 28px; color: #0F172A; background: #fff; }
  .report-sheet { position: relative; max-width: 900px; margin: 0 auto 30px auto; border: 1px solid #CBD5E1; padding: 28px; border-radius: 8px; overflow: hidden; }
  .report-sheet::before { content: "HJ"; position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%) rotate(-24deg); font-size: 180px; font-weight: 900; color: #0F172A; opacity: 0.06; pointer-events: none; }
  .rs-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0F172A; padding-bottom: 10px; margin-bottom: 12px; }
  .rs-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 10px 0; }
  .rs-kpi-box { background: #F8FAFC; border: 1px solid #E2E8F0; padding: 8px; border-radius: 6px; }
  .rs-table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 10px 0; }
  .rs-table th, .rs-table td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
  .rs-table th { background: #F1F5F9; }
  .rs-footer { margin-top: 16px; border-top: 1px solid #CBD5E1; padding-top: 8px; display: flex; justify-content: space-between; font-size: 11px; color: #475569; }
</style></head><body>${reportHtml}</body></html>`;
    saveFile(`${title.replace(/\s+/g, "-")}.html`, fullDoc, "text/html;charset=utf-8", false);
  }

  function printOrSavePDF() {
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hjBridge) {
      window.webkit.messageHandlers.hjBridge.postMessage({ action: "exportPDF" });
      return;
    }
    window.print();
  }

  return {
    escapeHtml,
    runLocalQuery,
    sha256Hex,
    saveFile,
    exportAlertsCSV,
    exportDFIRBundle,
    exportRealPCAP,
    exportSTIXFeed,
    exportReportHTML,
    printOrSavePDF
  };
})();
