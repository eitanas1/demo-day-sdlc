'use strict';

const { v4: uuidv4 } = require('uuid');

const EVENT_NAME = 'Spring AI Demo Day 2026';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const [admins] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE email = 'admin@demoday.com' LIMIT 1"
    );
    if (!admins.length) return;
    const adminId = admins[0].id;

    const [existing] = await queryInterface.sequelize.query(
      `SELECT id FROM events WHERE name = '${EVENT_NAME}' LIMIT 1`
    );
    if (existing.length) return;

    const now = new Date();
    const eventId = uuidv4();

    await queryInterface.bulkInsert('events', [
      {
        id: eventId,
        name: EVENT_NAME,
        date: new Date().toISOString().slice(0, 10),
        time_limit: 7,
        description: 'Annual AI & product hackathon demo day.',
        status: 'draft',
        created_by: adminId,
        judge_invite_token: uuidv4(),
        created_at: now,
        updated_at: now,
      },
    ]);

    const criteria = [
      { id: uuidv4(), name: 'Technical Complexity', sort_order: 0 },
      { id: uuidv4(), name: 'Product Quality', sort_order: 1 },
      { id: uuidv4(), name: 'Presentation', sort_order: 2 },
    ];
    await queryInterface.bulkInsert(
      'criteria',
      criteria.map((c) => ({
        id: c.id,
        event_id: eventId,
        name: c.name,
        sort_order: c.sort_order,
        created_at: now,
        updated_at: now,
      }))
    );

    const teams = [
      { id: uuidv4(), name: 'NeuralPulse', members: 'Dana, Eli', sort_order: 0 },
      { id: uuidv4(), name: 'CivicFlow, Inc.', members: 'Sam, Jordan', sort_order: 1 },
      { id: uuidv4(), name: 'CodeCraft', members: 'Priya, Leo', sort_order: 2 },
    ];
    await queryInterface.bulkInsert(
      'teams',
      teams.map((t) => ({
        id: t.id,
        event_id: eventId,
        name: t.name,
        members: t.members,
        sort_order: t.sort_order,
        created_at: now,
        updated_at: now,
      }))
    );

    const judges = [
      { id: uuidv4(), name: 'Maya Lin', title: 'VP Engineering', company: 'Acme AI' },
      { id: uuidv4(), name: 'Alex Rivera', title: 'Principal PM', company: 'CloudScale' },
    ];
    await queryInterface.bulkInsert(
      'users',
      judges.map((j) => ({
        id: j.id,
        name: j.name,
        title: j.title,
        company: j.company,
        role: 'judge',
        created_at: now,
        updated_at: now,
      }))
    );

    await queryInterface.bulkInsert(
      'event_judges',
      judges.map((j) => ({
        id: uuidv4(),
        event_id: eventId,
        user_id: j.id,
        created_at: now,
        updated_at: now,
      }))
    );

    const scoreRows = [
      // NeuralPulse: both judges scored all 3 criteria
      { team: 0, crit: 0, judge: 0, value: 5 },
      { team: 0, crit: 1, judge: 0, value: 4 },
      { team: 0, crit: 2, judge: 0, value: 5 },
      { team: 0, crit: 0, judge: 1, value: 4 },
      { team: 0, crit: 1, judge: 1, value: 5 },
      { team: 0, crit: 2, judge: 1, value: 4 },
      // CivicFlow, Inc.: only Maya Lin scored
      { team: 1, crit: 0, judge: 0, value: 4 },
      { team: 1, crit: 1, judge: 0, value: 3 },
      { team: 1, crit: 2, judge: 0, value: 4 },
      // CodeCraft: both judges scored
      { team: 2, crit: 0, judge: 0, value: 3 },
      { team: 2, crit: 1, judge: 0, value: 4 },
      { team: 2, crit: 2, judge: 0, value: 3 },
      { team: 2, crit: 0, judge: 1, value: 4 },
      { team: 2, crit: 1, judge: 1, value: 3 },
      { team: 2, crit: 2, judge: 1, value: 4 },
    ];

    await queryInterface.bulkInsert(
      'scores',
      scoreRows.map((s) => ({
        id: uuidv4(),
        event_id: eventId,
        team_id: teams[s.team].id,
        criterion_id: criteria[s.crit].id,
        judge_id: judges[s.judge].id,
        value: s.value,
        created_at: now,
        updated_at: now,
      }))
    );

    await queryInterface.bulkInsert('team_comments', [
      {
        id: uuidv4(),
        event_id: eventId,
        team_id: teams[0].id,
        judge_id: judges[0].id,
        comment: 'Strong architecture and clear live demo.',
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        event_id: eventId,
        team_id: teams[1].id,
        judge_id: judges[0].id,
        comment: 'Great problem space, needs more polish on edge cases.',
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('events', { name: EVENT_NAME });
  },
};
