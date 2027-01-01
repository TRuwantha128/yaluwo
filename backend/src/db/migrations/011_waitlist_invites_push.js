// The waiting list for full trips, personal invite links and notifications on the phone. Only adds tables.
export async function up(knex) {
  await knex.schema.createTable('trip_waitlist', (t) => {
    t.bigIncrements('id') // the order of the line
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
    t.unique(['trip_id', 'user_id'])
  })
  await knex.schema.createTable('invite_codes', (t) => {
    t.bigInteger('user_id').unsigned().primary().references('users.id').onDelete('CASCADE')
    t.string('code', 16).notNullable().unique()
  })
  await knex.schema.createTable('invites_used', (t) => {
    t.bigInteger('user_id').unsigned().primary().references('users.id').onDelete('CASCADE') // the new person: invited once
    t.bigInteger('invited_by').unsigned().notNullable().references('users.id').onDelete('CASCADE').index()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  await knex.schema.createTable('push_devices', (t) => {
    t.bigIncrements('id')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE').index()
    t.string('endpoint', 600).notNullable().unique()
    t.string('p256dh', 120).notNullable()
    t.string('auth', 60).notNullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  // The server's own key pair for phone notifications, made on first use. The private half is encrypted.
  await knex.schema.createTable('push_keys', (t) => {
    t.integer('id').primary()
    t.string('public_key', 200).notNullable()
    t.text('private_key_enc').notNullable()
  })
}

export async function down(knex) {
  for (const t of ['push_keys', 'push_devices', 'invites_used', 'invite_codes', 'trip_waitlist']) await knex.schema.dropTableIfExists(t)
}
