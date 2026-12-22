/**
 * Escape a single cell value according to RFC 4180 CSV rules.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Build a safe kebab-case `.csv` filename from an event name.
 */
export function slugifyFilename(eventName) {
  const slug = String(eventName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `${slug}-scores.csv` : 'scoring-summary.csv';
}

/**
 * Build a matrix CSV string from scoring summary data.
 */
export function buildScoringSummaryCsv({ criteria = [], judges = [], teams = [] }) {
  const pairColumns = criteria.flatMap((criterion) =>
    judges.map((judge) => `${criterion.name} (${judge.name})`)
  );
  const header = ['Rank', 'Team', ...pairColumns, 'Average Score', 'Completion'];

  const rows = teams.map((team, index) => {
    const scoreMap = new Map();
    const scoringJudges = new Set();
    for (const s of team.scores || []) {
      scoreMap.set(`${s.criterionId}:${s.judgeId}`, s.value);
      scoringJudges.add(s.judgeId);
    }

    const pairValues = criteria.flatMap((criterion) =>
      judges.map((judge) => {
        const val = scoreMap.get(`${criterion.id}:${judge.id}`);
        return val !== undefined ? val : '';
      })
    );

    const avg =
      team.averageScore !== null && team.averageScore !== undefined ? team.averageScore : '';

    let completion = '';
    if (judges.length > 0) {
      completion = team.isComplete
        ? 'Complete'
        : `Incomplete (${scoringJudges.size}/${judges.length} judges)`;
    }

    return [index + 1, team.name, ...pairValues, avg, completion];
  });

  return [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}

/**
 * Trigger a browser download for a CSV string.
 */
export function downloadCsv(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
