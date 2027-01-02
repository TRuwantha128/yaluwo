// Groups of a company, school or club; people who follow a trip that repeats; a van that drives the same road every
// week; who shows a phone number on a trip; and what is ready before real money. Only adds.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
const user = (t, col = 'user_id') => t.bigInteger(col).unsigned().notNullable().references('users.id').onDelete('CASCADE')
export async function up(knex) {
  await knex.schema.createTable('circles', (t) => {
    t.bigIncrements('id')
    t.string('code', 20).notNullable().unique()
    t.string('kind', 10).notNullable() // COMPANY | SCHOOL | CLUB | FAMILY
    t.string('name', 60).notNullable()
    user(t, 'owner_id').index()
    t.string('join_key', 40).notNullable().unique()
    made(t, knex)
  })
  await knex.schema.createTable('circle_members', (t) => {
    t.bigInteger('circle_id').unsigned().notNullable().references('circles.id').onDelete('CASCADE')
    user(t).index()
    made(t, knex)
    t.primary(['circle_id', 'user_id'])
  })
  await knex.schema.alterTable('trips', (t) => t.bigInteger('circle_id').unsigned().nullable().references('circles.id').index()) // no SET NULL: a trip of a group must never become public by itself
  await knex.schema.createTable('repeat_fans', (t) => {
    t.bigInteger('repeat_id').unsigned().notNullable().references('trip_repeats.id').onDelete('CASCADE')
    user(t).index()
    made(t, knex)
    t.primary(['repeat_id', 'user_id'])
  })
  await knex.schema.alterTable('van_deals', (t) => t.string('run', 20).nullable().index())
  await knex.schema.alterTable('trip_members', (t) => t.boolean('share_phone').notNullable().defaultTo(false))
  await knex.schema.createTable('launch_steps', (t) => {
    t.string('step', 20).primary()
    t.string('note', 200).nullable()
    t.bigInteger('done_by').unsigned().nullable().references('users.id').onDelete('SET NULL')
    t.datetime('done_at').notNullable().defaultTo(knex.fn.now())
  })
}
export async function down(knex) {
  await knex('trips').whereNotNull('circle_id').update({ hidden: true })
  for (const [t, c] of [['trip_members', 'share_phone'], ['van_deals', 'run'], ['trips', 'circle_id']]) await knex.schema.alterTable(t, (x) => x.dropColumn(c))
  for (const t of ['launch_steps', 'repeat_fans', 'circle_members', 'circles']) await knex.schema.dropTable(t)
}
