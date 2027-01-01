// Private trips, "trip again", following, voice messages, lost and found, speed warnings. Only adds.
const who = (t, name = 'user_id') => t.bigInteger(name).unsigned().notNullable().references('users.id').onDelete('CASCADE')
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
export async function up(knex) {
  await knex.schema.alterTable('trips', (t) => {
    t.boolean('private').notNullable().defaultTo(false)
    t.string('join_key', 32).nullable()
    t.bigInteger('again_of').unsigned().nullable().references('trips.id').onDelete('SET NULL')
  })
  await knex.schema.createTable('follows', (t) => {
    who(t)
    who(t, 'followed_id')
    made(t, knex)
    t.primary(['user_id', 'followed_id'])
    t.index('followed_id')
  })
  await knex.raw('ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_kind_check')
  await knex.raw("ALTER TABLE messages ADD CONSTRAINT messages_kind_check CHECK (kind IN ('TEXT', 'PHOTO', 'LOCATION', 'SYSTEM', 'VOICE'))")
  await knex.schema.alterTable('messages', (t) => { t.integer('voice_seconds').nullable() })
  // In the database, not on the server's disk: a free server forgets its disk when it restarts
  await knex.schema.createTable('voice_notes', (t) => {
    t.bigInteger('message_id').unsigned().primary().references('messages.id').onDelete('CASCADE')
    t.string('mime', 30).notNullable()
    t.binary('audio').notNullable()
    made(t, knex)
  })
  await knex.schema.createTable('lost_items', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    who(t)
    t.string('what', 120).notNullable()
    t.string('place', 120).nullable()
    t.string('status', 8).notNullable().defaultTo('LOST') // LOST | FOUND | BACK
    t.binary('image').nullable()
    made(t, knex)
  })
  await knex.schema.createTable('lost_answers', (t) => {
    t.bigIncrements('id')
    t.bigInteger('item_id').unsigned().notNullable().references('lost_items.id').onDelete('CASCADE').index()
    who(t)
    t.boolean('found').notNullable()
    t.string('text', 300).notNullable()
    t.binary('image').nullable()
    made(t, knex)
  })
  // How fast, when, which trip. Never where, and never whose phone.
  await knex.schema.createTable('speed_warnings', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.integer('kmh').notNullable()
    made(t, knex)
  })
}
export async function down(knex) {
  for (const t of ['speed_warnings', 'lost_answers', 'lost_items', 'voice_notes', 'follows']) await knex.schema.dropTableIfExists(t)
  await knex('messages').where({ kind: 'VOICE' }).del()
  await knex.raw('ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_kind_check')
  await knex.raw("ALTER TABLE messages ADD CONSTRAINT messages_kind_check CHECK (kind IN ('TEXT', 'PHOTO', 'LOCATION', 'SYSTEM'))")
  await knex.schema.alterTable('messages', (t) => t.dropColumn('voice_seconds'))
  await knex.schema.alterTable('trips', (t) => t.dropColumns('private', 'join_key', 'again_of'))
}
