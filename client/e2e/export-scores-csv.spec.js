import { test, expect } from '@playwright/test';

const ADMIN = { email: 'admin@demoday.com', password: 'Admin123!' };
const API_BASE = 'http://localhost:3000/api';

async function loginAsAdmin(request) {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: ADMIN,
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  return body.data.token;
}

async function createEventWithData(request, token, { name, withScores = true }) {
  const headers = { Authorization: `Bearer ${token}` };

  // Create event
  const today = new Date().toISOString().slice(0, 10);
  const eventRes = await request.post(`${API_BASE}/events`, {
    headers,
    data: { name, date: today, description: 'E2E CSV export test event' },
  });
  expect(eventRes.ok()).toBeTruthy();
  const event = (await eventRes.json()).data;

  // Create team with comma in name to test AC6 (CSV escaping)
  const teamRes = await request.post(`${API_BASE}/events/${event.id}/teams`, {
    headers,
    data: { name: 'Team Alpha, Inc.', members: 'Alice, Bob' },
  });
  expect(teamRes.ok()).toBeTruthy();
  const team = (await teamRes.json()).data;

  // Get default criteria
  const critRes = await request.get(`${API_BASE}/events/${event.id}/criteria`, { headers });
  expect(critRes.ok()).toBeTruthy();
  const criteria = (await critRes.json()).data;

  // Create judge invite and join as judge
  const inviteRes = await request.post(`${API_BASE}/events/${event.id}/judge-invite`, {
    headers,
  });
  expect(inviteRes.ok()).toBeTruthy();
  const { judge_invite_token: inviteToken } = (await inviteRes.json()).data;

  const judgeName = `Judge_${Date.now()}`;
  const joinRes = await request.post(`${API_BASE}/judge-invite/${inviteToken}/join`, {
    data: { name: judgeName, title: 'Lead Engineer', company: 'Acme' },
  });
  expect(joinRes.ok()).toBeTruthy();
  const judgeBody = await joinRes.json();
  const judgeToken = judgeBody.data.token;

  if (withScores && criteria.length > 0) {
    const scores = criteria.map((c) => ({ criterionId: c.id, value: 4 }));
    const scoreRes = await request.put(`${API_BASE}/events/${event.id}/teams/${team.id}/scores`, {
      headers: { Authorization: `Bearer ${judgeToken}` },
      data: { scores, comment: 'Solid work' },
    });
    expect(scoreRes.ok()).toBeTruthy();
  }

  return { event, team, criteria, judgeName, judgeToken };
}

async function signInAdminInBrowser(page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
}

test.describe('Export Scores CSV', () => {
  test('AC1: admin sees Export CSV button; judge is redirected from scoring summary', async ({
    page,
    request,
  }) => {
    const adminToken = await loginAsAdmin(request);
    const { event, judgeToken } = await createEventWithData(request, adminToken, {
      name: `CSV Auth ${Date.now()}`,
      withScores: true,
    });

    // Admin sees Export CSV button
    await signInAdminInBrowser(page);
    await page.goto(`/events/${event.id}/scoring-summary`);
    await expect(page.getByRole('heading', { name: 'Scoring Summary' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();

    // Judge is redirected away from /events/:id/scoring-summary
    await page.evaluate(
      ({ t, eventId }) => {
        localStorage.setItem('token', t);
        localStorage.setItem('user', JSON.stringify({ role: 'judge' }));
        localStorage.setItem('judgeEventId', eventId);
      },
      { t: judgeToken, eventId: event.id }
    );
    await page.goto(`/events/${event.id}/scoring-summary`);
    await expect(page).not.toHaveURL(`/events/${event.id}/scoring-summary`);
  });

  test('AC2, AC3, AC4, AC6: clicking Export CSV downloads properly formatted and escaped CSV', async ({
    page,
    request,
  }) => {
    const adminToken = await loginAsAdmin(request);
    const uniqueName = `Demo Day ${Date.now()}`;
    const { event, criteria, judgeName } = await createEventWithData(request, adminToken, {
      name: uniqueName,
      withScores: true,
    });

    await signInAdminInBrowser(page);
    await page.goto(`/events/${event.id}/scoring-summary`);
    await expect(page.getByRole('heading', { name: 'Scoring Summary' })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const download = await downloadPromise;

    const expectedSlug = uniqueName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    expect(download.suggestedFilename()).toBe(`${expectedSlug}-scores.csv`);

    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const csvText = Buffer.concat(chunks).toString('utf-8');
    const lines = csvText.trim().split(/\r?\n/);

    expect(lines.length).toBe(2);
    // Header has Rank, Team, criterion(judge) columns, Average Score, Completion
    expect(lines[0]).toContain('Rank,Team,');
    expect(lines[0]).toContain(`${criteria[0].name} (${judgeName})`);
    expect(lines[0]).toContain('Average Score,Completion');

    // AC6: Team name with comma is quoted
    expect(lines[1]).toContain('"Team Alpha, Inc."');
    // AC3/AC4: Score 4 is present
    expect(lines[1]).toContain(',4,');
  });

  test('AC5: Export CSV button is enabled when no scores have been submitted yet', async ({
    page,
    request,
  }) => {
    const adminToken = await loginAsAdmin(request);
    const { event } = await createEventWithData(request, adminToken, {
      name: `Empty Scores ${Date.now()}`,
      withScores: false,
    });

    await signInAdminInBrowser(page);
    await page.goto(`/events/${event.id}/scoring-summary`);
    await expect(
      page.getByText('No scores have been submitted yet. Judges need to complete scoring first.')
    ).toBeVisible();

    const exportBtn = page.getByRole('button', { name: 'Export CSV' });
    await expect(exportBtn).toBeVisible();
    await expect(exportBtn).toBeEnabled();

    const downloadPromise = page.waitForEvent('download');
    await exportBtn.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
  });

  test('AC7: displays Failed to export CSV when export fails', async ({ page, request }) => {
    const adminToken = await loginAsAdmin(request);
    const { event } = await createEventWithData(request, adminToken, {
      name: `Export Error ${Date.now()}`,
      withScores: true,
    });

    await signInAdminInBrowser(page);
    await page.goto(`/events/${event.id}/scoring-summary`);
    await expect(page.getByRole('heading', { name: 'Scoring Summary' })).toBeVisible();

    // Simulate failure in client-side blob URL creation
    await page.evaluate(() => {
      URL.createObjectURL = () => {
        throw new Error('Simulated export failure');
      };
    });

    await page.getByRole('button', { name: 'Export CSV' }).click();
    await expect(page.getByText('Failed to export CSV')).toBeVisible();
  });
});
