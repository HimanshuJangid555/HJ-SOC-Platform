<div align="center">

# HJ COMMAND DECK v4.2 PRO

**Unified Offline SOC Workbench — SIEM · EDR/XDR · SOAR · NDR/PCAP · Threat Intel/VM · Deception · BAS**

[![Live Demo](https://img.shields.io/badge/Launch-Live_Web_Demo-0ea5e9?style=for-the-badge&logo=googlechrome&logoColor=white)](https://himanshujangid555.github.io/HJ-SOC-Platform/)
[![Release v1.0.0](https://img.shields.io/github/v/release/HimanshuJangid555/HJ-SOC-Platform?style=for-the-badge&color=10b981)](https://github.com/HimanshuJangid555/HJ-SOC-Platform/releases/latest)
[![macOS Intel & Apple Silicon](https://img.shields.io/badge/macOS-Intel_%26_Apple_Silicon-1e293b?style=for-the-badge&logo=apple)](https://github.com/HimanshuJangid555/HJ-SOC-Platform/releases/latest)
[![Windows x64](https://img.shields.io/badge/Windows-x64_EXE-2563eb?style=for-the-badge&logo=windows)](https://github.com/HimanshuJangid555/HJ-SOC-Platform/releases/latest)
[![Zero AI / API](https://img.shields.io/badge/100%25_Offline-Zero_External_API-f97316?style=for-the-badge)](#privacy--offline-guarantee)
[![License: MIT](https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge)](LICENSE)

</div>

---

**HJ COMMAND DECK** unifies the five core Security Operations Center (SOC) pillars—**SIEM**, **EDR/XDR**, **SOAR & Case Management**, **Network/NDR & Wireshark-style Packet Forensics**, and **Threat Intelligence & Vulnerability Management**—into one low-glare dark operational workbench, while turning real-world SOC blind spots (**Asset Criticality / CMDB Sync**, **Deception / Honeypots**, **Shift-Handover Context**, and **Breach & Attack Simulation (BAS)**) into first-class features.

---

## Try Immediately or Install in One Command

### Option 1 — Instant Browser Launch (Zero Install)
Open the live offline-capable web app directly on GitHub Pages:
> **[https://himanshujangid555.github.io/HJ-SOC-Platform/](https://himanshujangid555.github.io/HJ-SOC-Platform/)**

### Option 2 — One-Line macOS Installer (Auto-detects Intel `x86_64` & Apple Silicon `arm64`)
Downloads the right `.dmg` from Releases, installs `HJ Command Deck.app` to `/Applications`, clears Gatekeeper quarantine automatically, and launches:
```bash
curl -fsSL https://raw.githubusercontent.com/HimanshuJangid555/HJ-SOC-Platform/main/install-macos.sh | bash
```

### Option 3 — One-Line Windows x64 Installer (PowerShell)
Downloads the standalone GUI `.exe`, unblocks it, adds a Desktop shortcut, and launches:
```powershell
irm https://raw.githubusercontent.com/HimanshuJangid555/HJ-SOC-Platform/main/install-windows.ps1 | iex
```

### Option 4 — Manual Downloads (GitHub Releases)
| Platform | Architecture | Installer / Binary |
| :--- | :--- | :--- |
| **macOS (Intel)** | `x86_64` | [`HJ-SOC-Platform-1.0.0-macOS-Intel.dmg`](https://github.com/HimanshuJangid555/HJ-SOC-Platform/releases/download/v1.0.0/HJ-SOC-Platform-1.0.0-macOS-Intel.dmg) |
| **macOS (Apple Silicon)** | `arm64` (M1/M2/M3/M4) | [`HJ-SOC-Platform-1.0.0-macOS-AppleSilicon.dmg`](https://github.com/HimanshuJangid555/HJ-SOC-Platform/releases/download/v1.0.0/HJ-SOC-Platform-1.0.0-macOS-AppleSilicon.dmg) |
| **Windows** | `x64` (`PE32+ GUI`) | [`HJ-SOC-Platform-1.0.0-Windows-x64.exe`](https://github.com/HimanshuJangid555/HJ-SOC-Platform/releases/download/v1.0.0/HJ-SOC-Platform-1.0.0-Windows-x64.exe) |

<details>
<summary><b>Manual macOS Gatekeeper Note (if installing DMG by hand)</b></summary>

Because the macOS `.dmg` builds are ad-hoc signed, if macOS displays *"cannot be opened because the developer cannot be verified"*, either right-click **`HJ Command Deck.app` → Open**, or run:
```bash
xattr -cr "/Applications/HJ Command Deck.app"
open "/Applications/HJ Command Deck.app"
```
</details>

### Option 5 — Run Locally from Source (Any OS)
```bash
git clone https://github.com/HimanshuJangid555/HJ-SOC-Platform.git
cd HJ-SOC-Platform
python3 -m http.server 8080
# Open http://localhost:8080/app/
```

---

## Visual Overview

| Command Deck (SIEM + MITRE Heatmap) | Query Studio (SPL / KQL / YARA-L / AQL / ES\|QL) |
| :---: | :---: |
| ![Command Deck](screenshots/01-command-deck.png) | ![Query Studio](screenshots/02-query-studio.png) |
| **Attack Storyline & Gap Detector** | **Executive Brief & Shift Handover** |
| ![Attack Storyline](screenshots/03-attack-storyline.png) | ![Executive Reports](screenshots/04-executive-reports.png) |

---

## Core Modules & Capabilities

1. **Command Deck (`Dash`) — SIEM + KPIs + MITRE ATT&CK:**
   - Open Alerts (Critical/High/Med), MTTA, MTTR, Noise Reduction % with sparklines.
   - Interactive 11-tactic MITRE ATT&CK heatmap (click any cell to filter alerts).
   - Right Inspector Drawer with Process Tree Preview, Local IOC Enrichment, Raw JSON (`Copy JSON`), Analyst Notes, and containment buttons (`Isolate Host`, `Trigger Playbook`, `Escalate`, `Dismiss`).
2. **Triage & Query Studio (`Hunt`):**
   - Local deterministic query engine supporting **SPL**, **KQL**, **YARA-L**, **AQL**, and **ES|QL** (`severity>=HIGH`, `host=`, `user=`, `mitre=`, `blind_spot=true`, `| stats count by ...`, `| limit N`).
   - 24h Alert Density histogram + 180-day CERT-In hot retention tracker.
3. **Attack Storyline & EDR/XDR (`Storyline`):**
   - Interactive node-edge Attack Storyline Graph + synced Chronological Timeline + Mini SOAR Playbook Flow.
   - Retention & coverage benchmarks for CrowdStrike Falcon, Microsoft Defender XDR, SentinelOne Singularity, and Palo Alto Cortex XDR.
4. **SOAR & Case Management (`Cases`):**
   - 5-stage Kanban queue (`New`, `Triaging`, `Approval Pending`, `Contained`, `Closed`).
   - Mandatory Closure Decision Log (`True Positive`, `Benign Admin`, `Needs Tuning`) + Playbook API/Schema Drift Monitor.
5. **Network / NDR & Packet Forensics (`NDR/PCAP`):**
   - Wireshark-style 3-pane packet table, Zeek/Suricata protocol tree dissection, and Hex/ASCII dump.
   - EDR PID correlation, TLS 1.3 encrypted blind-spot badges, and real binary **`.pcap`** & **`.ndjson`** exports.
6. **Threat Intelligence & Vulnerability Management (`TI / VM`):**
   - OpenCTI / MISP IOC feed with automated stale-IOC decay filter + **STIX 2.1** JSON bundle export.
   - Tenable Nessus / Qualys / OpenVAS CVE prioritization with point-in-time scan blind spots.
7. **Assets, Deception, BAS & Cross-Stack Gap Matrix (`Assets/Gaps`):**
   - CMDB Asset Criticality sync, internal SSH/SMB/MSSQL honeypot tripwires, and deterministic Breach & Attack Simulation (BAS) rule verification.
8. **Reporting & DFIR Exports (`Reports`):**
   - Light-mode printable Executive Security Brief & interactive Shift Handover Document with subtle `HJ` watermark and `Created by HJ` footer.
   - One-click **PDF**, **HTML**, **CSV** (`# creator: HJ`), **PCAP**, **STIX 2.1**, and **SHA-256 Chain-of-Custody DFIR Evidence Manifest** exports.

---

## Keyboard Shortcuts
- `/` — Focus Global Search
- `?` — Open Quick Start Guide
- `Esc` — Close open modal

---

## Privacy & Offline Guarantee
- **0 External APIs:** Zero AI/LLM calls, zero external telemetry, zero user API keys required.
- **Deterministic Local Persistence:** Preferences, analyst notes, cases, and handover checklists are stored locally.

---

## Repository Structure
```text
HJ-SOC-Platform/
├── index.html             # GitHub Pages entry redirect
├── app/                   # Offline SOC web workbench (HTML/CSS/JS)
├── macos/                 # Native Cocoa WKWebView wrapper & DMG build script
├── windows/               # Native Go GUI wrapper & Windows x64 EXE build script
├── install-macos.sh       # One-line macOS Intel & Apple Silicon installer
├── install-windows.ps1    # One-line Windows x64 PowerShell installer
├── screenshots/           # UI & Report previews
└── LICENSE                # MIT License
```

*Created by [Himanshu Sharma (HJ)](https://github.com/HimanshuJangid555)*
