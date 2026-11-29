# Graph Report - Pixel Minds  (2026-11-29)

## Corpus Check
- 139 files · ~327,038 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 865 nodes · 1866 edges · 47 communities (37 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ddf3ef05`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- compilerOptions
- authRedirect.ts
- components.json
- compilerOptions
- Pixel Minds
- dependencies
- plugins
- ui.tsx
- tsconfig.json
- SubmitOpportunity.tsx
- data.ts
- pixels.tsx
- vite
- rules/graphify.md
- workflows/graphify.md
- pages.tsx
- NotFound.tsx
- Icons.tsx
- store.tsx
- sign-artifacts.cjs
- vercel.json
- devDependencies
- GooeyNav.tsx
- send-email.ts
- scripts
- manifest.json
- verify-apk.cjs
- ErrorBoundary
- LauncherActivity
- build-twa.cjs
- @types/react
- package.json
- Application
- DelegationService
- gradlew
- tsx
- typescript
- sw.js

## God Nodes (most connected - your core abstractions)
1. `useAuth()` - 51 edges
2. `react` - 49 edges
3. `Admin()` - 28 edges
4. `PostCard` - 27 edges
5. `useApp()` - 25 edges
6. `supabase` - 24 edges
7. `Composer()` - 21 edges
8. `compilerOptions` - 19 edges
9. `recordAuditLog()` - 16 edges
10. `Profile()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `initialOpps` --calls--> `getOpportunityDeadlineInfo()`  [EXTRACTED]
  src/data.ts → src/utils/dateUtils.ts
- `loadData()` --calls--> `getPublishedOpportunities()`  [EXTRACTED]
  src/pages/Explore.tsx → src/services/opportunities.ts
- `Composer()` --indirect_call--> `IconMessage()`  [INFERRED]
  src/ui.tsx → src/components/FeedIcons.tsx
- `Composer()` --indirect_call--> `IconTrophy()`  [INFERRED]
  src/ui.tsx → src/components/FeedIcons.tsx
- `Composer()` --indirect_call--> `IconLightbulb()`  [INFERRED]
  src/ui.tsx → src/components/FeedIcons.tsx

## Import Cycles
- 2-file cycle: `src/services/admin.ts -> src/services/announcements.ts -> src/services/admin.ts`

## Communities (47 total, 10 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.05
Nodes (66): react, AdminLogin, App(), Applications, ErrorPage, ForgotPassword, Login, Notifications (+58 more)

### Community 1 - "compilerOptions"
Cohesion: 0.07
Nodes (26): DOM, src, src/tests, vite/client, compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly (+18 more)

### Community 2 - "authRedirect.ts"
Cohesion: 0.60
Nodes (4): CANONICAL_PRODUCTION_ORIGIN, getAuthRedirectUrl(), getCanonicalOrigin(), OriginLocationLike

### Community 3 - "components.json"
Cohesion: 0.09
Nodes (23): aliases, components, hooks, lib, ui, utils, Authorization, headers (+15 more)

### Community 4 - "compilerOptions"
Cohesion: 0.10
Nodes (19): node, vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection (+11 more)

### Community 5 - "Pixel Minds"
Cohesion: 0.14
Nodes (13): 1. Clone the repository, 2. Install dependencies, 3. Configure environment variables, Development Commands, Getting Started, Key Features, License, Overview (+5 more)

### Community 6 - "dependencies"
Cohesion: 0.10
Nodes (21): firebase, gsap, lucide-react, nodemailer, dependencies, firebase, gsap, lucide-react (+13 more)

### Community 7 - "plugins"
Cohesion: 0.22
Nodes (8): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema, oxc, typescript, warn

### Community 8 - "ui.tsx"
Cohesion: 0.06
Nodes (82): AuthPromptModal(), AuthPromptModalProps, ConfirmModal(), ConfirmModalProps, IconBadge(), IconBook(), IconBookmark(), IconBriefcase() (+74 more)

### Community 10 - "SubmitOpportunity.tsx"
Cohesion: 0.07
Nodes (34): SubmitOpportunity, SubmissionDetailModal(), SubmissionDetailModalProps, AdminOpportunityForm(), FormState, INITIAL_FORM, PRESET_TAGS, sanitizeDescription() (+26 more)

### Community 15 - "data.ts"
Cohesion: 0.06
Nodes (37): Explore, ClickStack(), ClickStackProps, EVENT_CATEGORIES, OpportunityAttachmentItem, SearchableOpportunitySelector(), SearchableOpportunitySelectorProps, POPULAR_KEYWORDS (+29 more)

### Community 16 - "pixels.tsx"
Cohesion: 0.08
Nodes (22): CELEBRATION_COLORS, CelebrationConfetti(), Particle, LEVEL_METAS, LevelMeta, LevelUpOverlay(), LevelUpOverlayProps, ALL_LEVEL_TILES (+14 more)

### Community 24 - "pages.tsx"
Cohesion: 0.05
Nodes (93): AnnouncementModal(), FAQ_DATA, FAQItem, FAQSection(), rankOf(), tierInfo(), Admin(), AdminCMS() (+85 more)

### Community 25 - "NotFound.tsx"
Cohesion: 0.25
Nodes (6): NotFound, BurstParticle, DEFAULT_PIXELS, EXPLOSION_COLORS, FLICKER_NODES, Shockwave

### Community 26 - "Icons.tsx"
Cohesion: 0.02
Nodes (92): Activity, AlertCircle, AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, Award, BarChart2 (+84 more)

### Community 27 - "store.tsx"
Cohesion: 0.15
Nodes (24): OPPORTUNITY_REASONS, POST_REASONS, ReportModal(), ReportModalProps, Applications(), confirmOpportunityRegistration(), getLocalStorageApplications(), getUserApplications() (+16 more)

### Community 29 - "sign-artifacts.cjs"
Cohesion: 0.12
Nodes (15): aabStat, alignedApk, apksignerBat, apkStat, { execSync }, fs, keystore, path (+7 more)

### Community 32 - "vercel.json"
Cohesion: 0.50
Nodes (3): headers, rewrites, $schema

### Community 33 - "devDependencies"
Cohesion: 0.11
Nodes (19): autoprefixer, oxlint, devDependencies, autoprefixer, oxlint, @playwright/test, postcss, tailwindcss (+11 more)

### Community 34 - "GooeyNav.tsx"
Cohesion: 0.09
Nodes (31): bezier(), build(), clamp01(), compile(), DropState, getSidebarActiveIndex(), NavItemDef, parse() (+23 more)

### Community 35 - "send-email.ts"
Cohesion: 0.22
Nodes (12): ALLOWED_ORIGIN_PATTERNS, APP_URL, buildRegistrationHtml(), buildSubmissionHtml(), checkRateLimit(), escapeHtml(), handler(), isAllowedOrigin() (+4 more)

### Community 36 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, test:integration

### Community 37 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, scope, short_name (+2 more)

### Community 44 - "verify-apk.cjs"
Cohesion: 0.18
Nodes (10): apkPath, checks, classesDexPath, dexdumpOutput, { execSync }, fs, path, rootDir (+2 more)

### Community 45 - "ErrorBoundary"
Cohesion: 0.20
Nodes (3): ErrorBoundary, Props, State

### Community 47 - "LauncherActivity"
Cohesion: 0.48
Nodes (4): android.net.Uri, android.os.Bundle, Override, LauncherActivity

### Community 48 - "build-twa.cjs"
Cohesion: 0.33
Nodes (4): { execSync }, fs, http, path

### Community 50 - "package.json"
Cohesion: 0.40
Nodes (4): name, private, type, version

### Community 53 - "gradlew"
Cohesion: 0.83
Nodes (3): gradlew script, die(), warn()

## Knowledge Gaps
- **339 isolated node(s):** `$schema`, `typescript`, `oxc`, `react/rules-of-hooks`, `warn` (+334 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `GooeyNav.tsx`, `plugins`, `ui.tsx`, `SubmitOpportunity.tsx`, `ErrorBoundary`, `data.ts`, `pixels.tsx`, `pages.tsx`, `NotFound.tsx`, `Icons.tsx`, `store.tsx`?**
  _High betweenness centrality (0.200) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `App.tsx` to `GooeyNav.tsx`, `ui.tsx`, `SubmitOpportunity.tsx`, `pixels.tsx`, `pages.tsx`, `store.tsx`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `plugins` connect `plugins` to `App.tsx`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **What connects `$schema`, `typescript`, `oxc` to the rest of the system?**
  _339 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05485148514851485 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.07407407407407407 - nodes in this community are weakly interconnected._
- **Should `components.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._