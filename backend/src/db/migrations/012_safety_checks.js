// "Tell my family if I do not check in": the contact's email, the running checks and addresses that said no. Only adds.
export async function up(knex) {
  await knex.schema.alterTable('emergency_contacts', (t) => {
    t.string('email', 190).nullable()
    t.datetime('email_told_at').nullable() // when the contact was told that they were chosen
  })
  await knex.schema.createTable('safety_checks', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE').index()
    t.datetime('due_at').notNullable()
    t.datetime('alert_at').notNullable().index()
    t.string('note', 120).nullable()
    t.string('contact_name', 120).notNullable()
    t.string('contact_email', 190).nullable() // removed when the check ends well
    t.string('provider_id', 80).nullable() // the email that waits at the email service
    t.string('status', 10).notNullable().defaultTo('ACTIVE') // ACTIVE, SAFE, ALERTED
    t.boolean('reminded').notNullable().defaultTo(false)
    t.datetime('ended_at').nullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  await knex.raw("create unique index safety_checks_one_active on safety_checks (user_id) where status = 'ACTIVE'")
  // Only a keyed hash: enough to respect a "no", not enough to read the address
  await knex.schema.createTable('safety_email_stops', (t) => {
    t.string('email_hash', 64).primary()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

export async function down(knex) {
  for (const t of ['safety_email_stops', 'safety_checks']) await knex.schema.dropTableIfExists(t)
  await knex.schema.alterTable('emergency_contacts', (t) => t.dropColumns('email', 'email_told_at'))
}
