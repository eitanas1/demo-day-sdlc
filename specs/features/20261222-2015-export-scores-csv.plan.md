# Implementation Plan: Export Scores CSV

Spec: [20261222-2015-export-scores-csv.md](file:///Users/eitana/Desktop/AI%20Academy/demo-day-sdlc/specs/features/20261222-2015-export-scores-csv.md)

## Approach
Generate the CSV client-side from the `summaryData` (`{ event, criteria, judges, teams }`) already fetched by `getScoringsSummary(eventId)` on `ScoringsSummaryPage.jsx`. Pure CSV formatting, RFC 4180 escaping, filename slugification, and browser Blob download logic will live in a new utility module `client/src/utils/csvExport.js`, keeping `ScoringsSummaryPage.jsx` focused on UI state and error handling.

No server changes or database migrations are needed. Because `CLAUDE.md` does not configure a client-side unit test runner (only `server/` Jest + supertest and `client/` Playwright E2E), the CSV helper will be verified end-to-end by `client/e2e/export-scores-csv.spec.js`.

## Coverage
| Spec item | How it is satisfied |
|---|---|
| AC1 (Button visibility & role access) | `Export CSV` `<Button>` rendered on `ScoringsSummaryPage.jsx` (which is already protected by `AdminRoute`). |
| AC2 (CSV download — happy path) | `downloadCsv` creates a `text/csv;charset=utf-8;` `Blob`, generates an object URL, and triggers `<a download="<kebab-case-event-name>-scores.csv">` (falling back to `scoring-summary.csv`). |
| AC3 (CSV matrix structure) | `buildScoringSummaryCsv` outputs header `Rank`, `Team`, one `<Criterion> (<Judge>)` column per `(criterion, judge)` pair, `Average Score`, `Completion`, and one row per team in `summaryData.teams` order. |
| AC4 (Missing values) | Missing `(criterion, judge)` scores and null `averageScore` are output as empty strings `""`. `Completion` is `Complete` or `Incomplete (x/y judges)` when `judges.length > 0`, otherwise `""`. |
| AC5 (Empty scores state) | `Export CSV` button is rendered in the page header above the empty-state card, so it remains visible and enabled when `hasNoScores` is true. |
| AC6 (CSV escaping) | `escapeCsvCell` wraps any value containing `,`, `"`, `\n`, or `\r` in double quotes and doubles internal `"` characters. |
| AC7 (Error handling) | `handleExportCsv` in `ScoringsSummaryPage.jsx` wraps CSV generation/download in `try/catch` and sets `exportError` to `'Failed to export CSV'`, rendered in an alert/error text. |
| UI contract (labels, states) | Uses exact heading `Scoring Summary`, back link `← Back to <event name>`, button `Export CSV`, and error `Failed to export CSV`. |

## Files to change
### Server
None.

### Client
- `client/src/utils/csvExport.js` (new): `escapeCsvCell`, `slugifyFilename`, `buildScoringSummaryCsv`, and `downloadCsv` helpers.
- `client/src/pages/ScoringsSummaryPage.jsx` (modified): Add `Export CSV` button in the header and `exportError` state/display for `Failed to export CSV`.

## Migrations
None.

## Tests to add
None. No server files are changed, and `CLAUDE.md` does not list a client unit test framework. `client/e2e/export-scores-csv.spec.js` (authored in `/qa` Phase 1) covers AC1–AC7.

## Risks and assumptions
- Assumes `summaryData` is non-null whenever `Export CSV` is visible (button is only rendered after loading completes without fetch error).
- Browser `URL.createObjectURL` and `document.createElement('a').click()` are used for download; `try/catch` surfaces any failure as `Failed to export CSV`.
