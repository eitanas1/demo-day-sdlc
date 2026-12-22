# Export Scores CSV

## Summary
Admins can download a CSV file of an event's scoring summary directly from the Scoring Summary page (`/events/:id/scoring-summary`). This lets admins share, archive, or further analyze team rankings and per-criterion/per-judge scores in external spreadsheet tools without manually copying data from the UI.

## User stories
- As an admin, I want to click a download button on the Scoring Summary page so that I can export the event's scores as a CSV file.
- As an admin, I want the CSV to contain one row per team with columns for each criterion/judge and the overall average so that I can inspect both detailed and summary scores in a spreadsheet.
- As an admin, I want the download button to remain available even when no scores have been submitted yet so that I can still export the team/criteria structure or an empty-score sheet.
- As an admin, I want a clear error message if the CSV export fails so that I know the download did not complete and can retry.

## Acceptance criteria
- **AC1 (Button visibility & role access)**: On `/events/:id/scoring-summary`, an authenticated admin sees a button labeled `Export CSV`. Judges cannot access `/events/:id/scoring-summary` (redirected by `AdminRoute`) and receive `403` from any admin-only scoring summary endpoint.
- **AC2 (CSV download — happy path)**: Clicking `Export CSV` generates the CSV client-side from the loaded scoring summary data and triggers a browser file download of a `.csv` file named `<kebab-case-event-name>-scores.csv` (falling back to `scoring-summary.csv` if the event name cannot be slugified).
- **AC3 (CSV matrix structure)**: The downloaded CSV has a header row and one row per team (ordered by rank/average score descending, matching the Scoring Summary list). Columns are:
  - `Rank`
  - `Team`
  - One column per `(criterion, judge)` pair: `<Criterion> (<Judge>)`
  - `Average Score`
  - `Completion` (`Complete` or `Incomplete (x/y judges)` when judges exist; empty if no judges)
- **AC4 (Missing values)**: Where a judge has not scored a criterion for a team, the corresponding cell is empty or `—` (consistent across the file); where a team has no scores at all, `Average Score` is empty or `No scores`.
- **AC5 (Empty scores state)**: When an event has no scores submitted yet (`No scores have been submitted yet. Judges need to complete scoring first.`), the `Export CSV` button is still visible and enabled, and clicking it downloads a valid CSV containing the header row and any existing teams with empty score cells (or headers only if there are no teams).
- **AC6 (CSV escaping)**: Team names, criterion names, and judge names containing commas, double quotes, or newlines are properly RFC 4180 CSV-escaped (wrapped in double quotes, with internal double quotes doubled).
- **AC7 (Error handling)**: If the export fails (e.g., network/API error when fetching or generating the CSV), an error message `Failed to export CSV` is displayed to the admin without crashing the page.

## UI contract
- **Routes**:
  - `/events/:id/scoring-summary`: Admin only (`AdminRoute`). Judges are redirected away; unauthenticated users are redirected to `/login`.
- **Visible labels, headings, and buttons**:
  - Page heading: `Scoring Summary`
  - Back link: `← Back to <event name>`
  - Export button: `Export CSV`
- **Key states**:
  - **Loading**: While the scoring summary is loading, the skeleton is shown (no `Export CSV` button until loaded).
  - **Empty (no scores)**: Message `No scores have been submitted yet. Judges need to complete scoring first.` is shown, and `Export CSV` button is visible and enabled.
  - **Success**: `Export CSV` button is visible and enabled; clicking it triggers a `.csv` file download.
  - **Error**: If export fails, displays `Failed to export CSV`.
- **Assumed test data**:
  - An event with at least one criterion, at least one assigned judge, and at least one team with submitted scores (for happy-path export), plus an event with no submitted scores (for empty-state export).
  - Admin user credentials to access `/events/:id/scoring-summary`, and a judge user to verify access restriction.
- **`data-testid`**: None required; `Export CSV` is uniquely identifiable by its button role and text.

## Out of scope
- Exporting judge comments in the CSV (can be added later if needed).
- Exporting from the Event Detail page (`/events/:id`) or exporting across multiple events at once.
- Fixing existing scoring summary limitations noted in `docs/flows/admin-views-results.md` (e.g., pooled averages over score rows, non-shared tie ranks, rounding before sorting).
- Other export formats (XLSX, PDF, JSON).

## Open questions
None.
