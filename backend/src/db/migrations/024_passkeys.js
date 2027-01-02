// Login with the fingerprint, face or lock of the phone (passkeys). Only the public key is kept:
// the fingerprint and the face never leave the phone.
export async function up(knex) {
  await knex.schema.createTable('passkeys', (t) => {
    t.bigIncrements('id')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE').index()
    t.string('credential_id', 700).notNullable().unique()
    t.text('public_key').notNullable()
    t.bigInteger('counter').notNullable().defaultTo(0)
    t.json('transports').nullable()
    t.string('device', 60).notNullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
    t.datetime('last_used_at').nullable()
  })
  await knex.schema.createTable('passkey_challenges', (t) => {
    t.bigIncrements('id')
    t.string('challenge_hash', 64).notNullable().unique()
    t.bigInteger('user_id').unsigned().nullable().references('users.id').onDelete('CASCADE') // empty: a login
    t.datetime('expires_at').notNullable().index()
  })
}
export async function down(knex) {
  await knex.schema.dropTable('passkey_challenges')
  await knex.schema.dropTable('passkeys')
}
