// Group polls, the day plan, the read-only family link and "arrived safely" (workflow sections 11, 12 and 16).
// Only adds tables and one column.
export async function up(knex) {
  await knex.schema.alterTable('trips', (t) => t.json('day_plan').nullable())

  await knex.schema.createTable('trip_polls', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.bigInteger('created_by').unsigned().notNullable().references('users.id')
    t.string('question', 160).notNullable()
    t.json('options').notNullable()
    t.datetime('closes_at').notNullable()
    t.datetime('closed_at').nullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  await knex.schema.createTable('trip_poll_votes', (t) => {
    t.bigIncrements('id')
    t.bigInteger('poll_id').unsigned().notNullable().references('trip_polls.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.integer('option').notNullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
    t.unique(['poll_id', 'user_id'])
  })
  // Only the hash of the link is kept, like a password-reset link
  await knex.schema.createTable('trip_shares', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.string('token_hash', 64).notNullable().unique()
    t.datetime('revoked_at').nullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  await knex.schema.createTable('safe_arrivals', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.string('night', 10).notNullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
    t.unique(['trip_id', 'user_id', 'night'])
  })
}

export async function down(knex) {
  for (const t of ['safe_arrivals', 'trip_shares', 'trip_poll_votes', 'trip_polls']) await knex.schema.dropTableIfExists(t)
  await knex.schema.alterTable('trips', (t) => t.dropColumns('day_plan'))
}
