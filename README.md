# UK ISP Network Explorer

See how the UK's big broadband providers connect to the rest of the internet. Pick BT, Virgin Media, Sky or Vodafone UK and see the IP address blocks it announces, how widely those routes are seen, and the networks next to it in routes. All of it comes live from the public [RIPEstat Data API](https://stat.ripe.net/docs/data-api/) of the RIPE NCC.

**Live site: https://uk-isp-network-explorer.vercel.app**

Built with React, TypeScript and [GOV.UK Frontend](https://frontend.design-system.service.gov.uk/) styles for clear, accessible pages. It is an independent portfolio project, not affiliated with the RIPE NCC, GOV.UK or any provider.

## What it shows

For each provider (AS number in brackets):

| Section | RIPEstat data call | What you see |
| --- | --- | --- |
| Overview | `as-overview` | Registered holder, whether the network announces routes, the number block it came from |
| Routes announced now | `routing-status` | IPv4 and IPv6 prefix counts, IPv4 addresses and IPv6 /48 blocks covered, how many RIPE RIS peers see the routes, neighbours seen, first route seen |
| Prefixes seen recently | `announced-prefixes` | Every prefix seen in RIPEstat's two-week window, split into IPv4 and IPv6, in expandable lists |
| Neighbouring networks | `asn-neighbours` | Upstream-side, downstream-side and uncertain neighbour counts, and the top 8 upstream-side neighbours by RIPEstat "power", with their registered names |

Plus:

- **Compare**: routing status for all four providers in one table, with a bar chart of IPv4 address space.
- **What is BGP?**: a plain-English explainer of autonomous systems, ASNs, prefixes, BGP, visibility and neighbours, and what the site does not show.

### Providers and AS numbers

| Provider | ASN | Holder name returned by RIPEstat (14 December 2026) |
| --- | --- | --- |
| BT | AS2856 | BT-UK-AS British Telecommunications Limited |
| Virgin Media | AS5089 | NTL Virgin Media Limited |
| Sky | AS5607 | BSKYB-BROADBAND-AS Sky UK Limited |
| Vodafone UK | AS5378 | Vodafone Limited |

Each ASN was checked against RIPEstat `as-overview` before being added, and the page always shows the holder name RIPEstat returns. TalkTalk was left out: its well-known AS13285 is registered in RIPEstat to "Telecomms Remainco Limited", so the label could not be confirmed from the data alone.

### Numbers are never made up

- Every figure on the page is what RIPEstat returned. Nothing is hardcoded or estimated.
- Each section says where its numbers came from and when: "Live from the RIPEstat routing-status data call. Routing snapshot: 14 December 2026, 08:00 UTC."
- The two prefix counts can differ on purpose: "Routes announced now" is one routing snapshot, while "Prefixes seen recently" counts anything seen in a two-week window. Both are labelled.
- If a value is missing or impossible (for example more peers seeing a route than exist) it is shown as "Not reported" rather than guessed.

## Loading, errors and the saved copy

- The browser calls RIPEstat directly. CORS was checked: the Data API answers with `access-control-allow-origin: *`, so no proxy or server is needed. Requests include `sourceapp=uk-isp-network-explorer`, as RIPEstat asks.
- Each section loads on its own, so one slow or failing call does not hide the others. A hidden live region announces loading and completion.
- Every request has a 15 second timeout and is cancelled when you leave the page.
- If a call fails (network error, timeout, HTTP error, or data in an unexpected shape), that section shows a **saved copy** of RIPEstat data instead. It is marked with a yellow "Saved copy" tag, the date it was saved and the reason. An "Important" banner says which data is not live and offers **Try again**, which only asks again for the sections that were not live.
- The saved copy (`src/data/fallback.json`) is only downloaded when it is needed. Refresh it with `npm run fallback`.
- Live answers are kept for the session, so moving between a provider and the comparison does not ask RIPEstat again.

## Accessibility

Designed for WCAG 2.1 AA using GOV.UK patterns:

- Skip link, landmarks (header, navigation, main, footer), one `h1` per page and a page title for every view.
- After moving to another page, focus goes to the new heading and the page scrolls to the top, as with a full page load.
- The current page is marked with `aria-current` in the navigation.
- Live and saved data are told apart by text, not only by colour.
- Tables have captions and header cells. On small screens the comparison table scrolls sideways inside a labelled, keyboard-focusable region, so the page itself does not scroll sideways.
- The bar chart is decorative; the same numbers are in the text next to each bar and in the table.

## Tech

| Area | Choice |
| --- | --- |
| UI | React 19, TypeScript (strict) |
| Styles | govuk-frontend 6 Sass, imported per component, Arial fallback font |
| Build | Vite 8 |
| Tests | Vitest, Testing Library, axe-core, jsdom |
| Lint | ESLint 9 with typescript-eslint |
| CI | GitHub Actions: lint, typecheck, tests, build on every push and pull request |
| Hosting | Vercel, static files only |

GDS Transport is licensed for GOV.UK only, so this project uses the Arial fallback that GOV.UK Frontend documents. The component markup is a React reimplementation, so the GOV.UK JavaScript is not used.

### Layout of the code

- `src/lib/ripestat.ts`: URLs and strict parsers for the four data calls.
- `src/lib/data.ts`: fetching with fallback to the saved copy, the live cache, and the hooks that load sections and neighbour names.
- `src/lib/http.ts`, `src/lib/errors.ts`: fetch with timeout and cancellation, and plain-English error reasons.
- `src/lib/format.ts`: number, percentage and RIPEstat time formatting (UTC text, independent of the viewer's time zone).
- `src/lib/isps.ts`, `src/lib/route.ts`: the provider list and hash-based pages (`#/isp/bt`, `#/compare`, `#/about`).
- `src/pages/`, `src/components/`: the pages and the GOV.UK-style components.
- `tests/fixtures/`: real RIPEstat answers for BT (all four calls) and Vodafone UK (routing-status), saved on 14 December 2026.

## Run it locally

Node 20.9 or newer.

```bash
git clone https://github.com/ottonielmorais2008-rgb/uk-isp-network-explorer.git
cd uk-isp-network-explorer
npm install
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck, then production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run all tests once |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run fallback` | Download fresh RIPEstat data into the saved copy |

## Tests

`npm test` runs **106 tests** in 6 files, all passing when this README was written. No test calls the real API; they use saved real answers.

| File | Tests | Covers |
| --- | ---: | --- |
| `tests/ripestat.test.ts` | 36 | Parsing real BT answers for all four data calls: counts, visibility, time windows, neighbour counts and ordering. Rejects bad status, missing data, non-AS resources and non-numeric counts. Drops malformed, impossible and duplicate prefixes. IPv4 numeric sorting |
| `tests/format.test.ts` | 8 | Number grouping, percentages rounded down (312 of 313 is 99.6%, never 100%), divide by zero, RIPEstat UTC times, the same output in five time zones |
| `tests/isps.test.ts` | 19 | Provider list and AS numbers, the saved copy has and parses every call for every provider, holder names, page addresses |
| `tests/data.test.ts` | 10 | Live answers and the session cache, fallback with the right reason after HTTP error, network failure, unexpected data, invalid JSON and timeout, no fallback for unknown networks, cancellation |
| `tests/app.test.tsx` | 21 | Pages in jsdom with mocked RIPEstat: every section and label for BT, neighbour names, loading and status messages, full and partial fallback, retry that switches to live and only re-asks failed calls, comparison live and partly saved, cache reuse, explainer, not found, page titles, focus after navigation, skip link, keyboard |
| `tests/a11y.test.tsx` | 12 | axe-core (WCAG 2.0 and 2.1 A and AA plus best practice) on the whole document: home, each of the four providers, prefix lists open, loading, saved copy with banner, comparison live and saved, explainer, not found |

Also run and passing: `tsc --noEmit`, `eslint .` and `vite build`.

### Live accessibility check

On 14 December 2026 the deployed site (https://uk-isp-network-explorer.vercel.app) was checked in headless Google Chrome with [axe-core](https://github.com/dequelabs/axe-core) 4.14 (WCAG 2.0 and 2.1 A and AA rules plus best-practice rules), with live RIPEstat data and real layout and colour contrast. Failures were simulated in the browser by intercepting requests to RIPEstat.

**Result: 16 page states, 0 violations.** One state had items flagged as "needs review" (see the table).

| State | Violations |
| --- | ---: |
| Home | 0 |
| BT (AS2856), live | 0 |
| BT, both prefix lists open (676 elements checked for contrast) | 0 |
| Virgin Media (AS5089), live | 0 |
| Sky (AS5607), live | 0 |
| Vodafone UK (AS5378), live | 0 |
| Comparison, live | 0 |
| Explainer (What is BGP?) | 0 |
| Page not found | 0 |
| BT, saved copy after a simulated HTTP 503 | 0 |
| Comparison, saved copy after a simulated network failure | 0 |
| Sky, neighbours from the saved copy, other sections live | 0 |
| Vodafone UK, after a successful Try again | 0 |
| BT, loading (requests held open) | 0 |
| 375 px wide, BT | 0 |
| 375 px wide, comparison | 0 (21 "needs review" contrast items: table cells scrolled out of view inside the sideways-scrolling table, which axe cannot measure) |

The same run also confirmed, in the browser:

- All 37 requests to RIPEstat returned HTTP 200 with `access-control-allow-origin: *`.
- The page showed what RIPEstat returned at that moment. For BT that was 569 IPv4 and 7 IPv6 prefixes in the 08:00 UTC routing snapshot, and 572 IPv4 prefixes over the two-week window.
- Every section was labelled live with its data time, and each failure case showed the "Saved copy" labels and the banner.
- Try again switched all four sections back to live.
- After choosing a provider from the home page, focus moved to the provider's heading and the page title changed.
- No page scrolled sideways at 375 px.

An automated check finds only part of the accessibility problems, so this is not a claim of WCAG conformance.

### Not yet tested

- Manual testing with a screen reader (NVDA, JAWS, VoiceOver, TalkBack).
- Real phones and tablets, and browsers other than Chrome.
- Zoom to 200 to 400 percent, text-spacing overrides and Windows forced-colours mode.
- Colour contrast in the unit tests (jsdom has no layout). It was covered only by the live axe run above, in one browser, and not for comparison-table cells scrolled out of view on small screens.
- Behaviour under RIPEstat rate limiting (HTTP 429) beyond the general HTTP error path.
- Usability testing with real users.
- Neighbour names: if one name lookup fails while the neighbours themselves are live, the name comes from the saved copy without its own label.

## Data and licence

Routing data: [RIPEstat](https://stat.ripe.net/), a service of the RIPE NCC, used under its terms of service. Styles follow [GOV.UK Frontend](https://github.com/alphagov/govuk-frontend) (MIT).

Source code: [MIT](LICENSE).
