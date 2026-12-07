# FolioDesk — Free Global Document & ATS Resume Suite by ARIFUZZAMAN

**FolioDesk** is a modern, local-first desktop document studio and ATS resume suite designed for executives, job seekers, HR departments, consultants, and international applicants. Engineered with a crisp 5-zone native desktop workspace inspired by Apple Pages and Linear, FolioDesk lets you draft, refine, verify, and export publication-ready career, HR, business, and official visa documents with **zero API keys**, **zero paywalls**, and **100% local data privacy**.

---

## Key Highlights

- **5-Zone Native Windows Desktop Workspace**:
  - **Top Action Bar**: Inline document title editing, 6 international Target Standards, Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), Visual Layout Style Picker (`Modern`, `Classic`, `Minimal`, `Europass`), Letterhead, Signature, Verification QR, Version History drawer, Save Snapshot, and unified `Export` menu.
  - **Collapsible Left Navigator**: Instant template search (`Ctrl+K`), 22+ structured templates across Career & Job, HR & Office, Business & Client, and Official & Visa, plus Profile Vault, Saved Drafts, Preferences, and About.
  - **Center Document Stage**: Realistic A4 & US Letter sheet canvas with precision `60%–140%` zoom, direct click-to-edit text, floating inline text-selection toolbar, and calligraphic vector digital signatures.
  - **Right Inspector (`Details` | `Assistant` | `Review`)**: Compact forms with voice dictation, writing refinement with anti-cliché prose filtering, grammar & spelling checks, side-by-side clarity upgrades, and context-aware compliance scoring.
  - **Bottom Status Bar**: Live Sync status indicator, Global Language Picker (12+ world languages including English, Bengali, Arabic, Urdu, Spanish, French, German, Hindi with automatic RTL layout for Arabic & Urdu), A4/US Letter switcher, word & character count, and zoom slider.

- **6 Global Hiring & Protocol Standards**:
  - `Enterprise & MNC` · `Startup & SME` · `Government & UN/NGO` · `Europe & UK` · `Middle East & Asia` · `Official & B2B`
- **Real-Time Live Sync & Exchange Rates**:
  - Silently syncs updated global hiring standards and trending ATS keywords from `live-updates/manifest.json` alongside live international FX exchange rates for Quotations and Invoices—with automatic local cache fallbacks for seamless offline use.
- **Verifiable Vector QR & Version History**:
  - Toggle a purely local pure-SVG Verification QR code and deterministic document hash on letters, certificates, quotations, and invoices.
  - Restore earlier revisions in one click via the slide-over Version History drawer powered by local IndexedDB snapshots.
- **Flexible Export Suite**:
  - **Vector ATS PDF** (crisp text-selectable print output in A4 or US Letter)
  - **Editable Word (`.docx` XML)** compatible with Microsoft Word, LibreOffice, and Google Docs
  - **ATS Portal Plain Text** (1-click clean clipboard copy for online job portals)
  - **Ready-to-Send Email** (formatted email body, 3 suggested subject lines, and smart attachment reminders)

---

## Download for Windows (`.exe`)

Pre-built Windows 64-bit installers (**NSIS Setup** and **Portable `.exe`**) are automatically built and published on every release via GitHub Actions:

1. Open the **[GitHub Releases](https://github.com/fenibdnew/FolioDesk/releases/latest)** page.
2. Download either:
   - `FolioDesk-Setup-*-x64.exe` (Standard Windows Installer with Start Menu & desktop shortcut + auto-updates), or
   - `FolioDesk-Portable-*-x64.exe` (Zero-install standalone portable executable).

---

## Local Development

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start development server (http://localhost:3000)
npm run dev

# Type-check and build production bundle
npm run lint
npm run build

# Generate 256x256 PNG desktop application icon (built-in Node only)
node scripts/generate-icon.cjs
```

---

## Privacy & Legal Notice

100% Local Data Privacy · MIT Open-Source License · Built by **ARIFUZZAMAN**.

- All personal profile vault data, uploaded logos, digital signatures, and saved document drafts remain strictly local inside your device's IndexedDB and localStorage.
- Generated documents are provided as drafting assistance; users should verify all details, figures, and regulatory requirements prior to official submission.

---

## License

Released under the [MIT License](./LICENSE) — Copyright © 2026 **ARIFUZZAMAN**.
