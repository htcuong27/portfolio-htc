# Cuong Tan Huynh — Portfolio

Personal developer portfolio built with **Angular 20** (standalone components, Signals, `ChangeDetectionStrategy.OnPush`, lazy-loaded routes) and designed as a dual-theme **Kinetic Architectural Monograph** (`Obsidian Foundry` dark / `Swiss Archival Vellum` light).

All profile, career, project, skill, service, and language data is loaded dynamically from [`public/data.json`](public/data.json).

## Key Features

- **Dual-Theme Engine (`ThemeService`)**: Seamless switching between dark (`Obsidian Foundry`) and light (`Swiss Archival Vellum`) using the native **View Transitions API**, `localStorage` persistence (`htc-theme`), `prefers-reduced-motion` support, and a zero-FOUC bootstrap script in [`src/index.html`](src/index.html).
- **Architectural Shell & Masthead**: Sticky frosted masthead with chapter links, dynamic shipped-project count, live Ho Chi Minh City time (`Asia/Ho_Chi_Minh`, `tabular-nums`), and a floating bottom dock on mobile (`env(safe-area-inset-bottom)`).
- **Studio Identity Rail**: Responsive profile rail with 1-click **Download Resume (PDF)**, **Copy Email** feedback, and client-side **vCard (`.vcf`)** download generated from `public/data.json`.
- **Native `<dialog>` Command Palette (`⌘K` / `Ctrl+K`)**: Keyboard-navigable search across routes, all 9 production projects, all 12 core skills, and quick actions (theme switch, copy email, download Resume PDF, download `.vcf`, open LinkedIn).
- **Overview (`/about`)**: Editorial hero combining `Plus Jakarta Sans` and `Instrument Serif` italic, dynamic engineering footprint strip, interactive **Featured Systems Stage** (6 curated systems with deep-links to `/resume`), asymmetric **Architectural Discipline Ledger** with geometric SVGs, and interactive stack/language matrix.
- **Archive & Resume (`/resume`)**: Keyword search, organization selector (`.arch-select` with progressive enhancement via `appearance: base-select`), technology filter pills with project counts, URL query-param deep-linking (`?project=`, `?tech=`), direct **Download PDF** button, expandable 9-project specifications across 3 companies, interactive core-skill cross-filtering, deduplicated soft skills, education, and languages.
- **Dispatch (`/contact`)**: Direct contact actions with copy-to-clipboard, theme-aware embedded Ho Chi Minh City map, accessible reactive composer (`aria-invalid`, `aria-describedby`, focus routing), live **Dispatch Envelope Preview**, and **Dispatch Ready** handoff with pre-filled `mailto:` link and copyable brief.

## Documentation

- [`DESIGN.md`](DESIGN.md) — Single source of truth for the **Kinetic Architectural Monograph** design system, dual-theme tokens, typography, and global primitives.
- [`PRODUCT.md`](PRODUCT.md) — Product context, audience, real content boundaries, capabilities, and constraints.

## Project Map (Quick File Reference)

- **Data & Routing:** `public/data.json`, `src/app/app.routes.ts`, `src/app/app.config.ts`
- **Core Services & Models:**
  - `src/app/shared/services/data.service.ts` (`Portfolio` loader from `data.json`)
  - `src/app/shared/services/theme.service.ts` (dual-theme engine, `htc-theme`)
  - `src/app/shared/models/resume-pdf.model.ts` (`ResumePdfDocument` & `buildDefaultResumePdf`)
  - `src/app/shared/services/resume-pdf-config.service.ts` (reactive PDF state & `htc-resume-pdf-config-v1`)
  - `src/app/shared/services/resume-pdf-generator.service.ts` (lazy-loaded `jsPDF` vector exporter)
- **Pages:**
  - `src/app/pages/about/` (`/about`)
  - `src/app/pages/resume/` (`/resume` — includes Download PDF CTA)
  - `src/app/pages/contact/` (`/contact`)
- **Shell & Global Triggers:**
  - `src/app/shared/components/navbar/` (top masthead + mobile dock)
  - `src/app/shared/components/sidebar/` (identity rail + Download PDF CTA)
  - `src/app/shared/components/command-palette/` (`⌘K` dialog + Download PDF action)

## Tech Stack

- **Framework:** Angular 20.3 (`@angular/core`, `@angular/router`, `@angular/forms`, `@angular/cdk/layout`)
- **PDF Export:** `jspdf` (dynamically imported on demand — zero initial bundle overhead)
- **Styling:** SCSS design tokens & shared primitives (`src/app/theme/`, `src/styles.scss`)
- **Typography:** `Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono` (Google Fonts)
- **Icons:** Ionicons 7.1 & inline geometric SVGs
- **Testing:** Jasmine + Karma (`ChromeHeadless`)

## Getting Started

```bash
# Install dependencies
npm install

# Start local dev server at http://localhost:4200/
npm start

# Production build (outputs to dist/)
npm run build

# Run unit tests
npx ng test --watch=false --browsers=ChromeHeadless
```

> **Note:** The internal package name in `package.json` and `angular.json` remains `"porfolio"` to avoid changing existing build output paths.
