// A date for everyone, the check the day before, seats in the van. Only adds tables and columns.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
const tripPerson = (t) => {
  t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
  t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
  t.primary(['trip_id', 'user_id'])
}
export async function up(knex) {
  await knex.schema.createTable('trip_free_days', (t) => {
    tripPerson(t)
    t.jsonb('days').notNullable() // ["2027-02-06", ...]
    made(t, knex)
  })
  await knex.schema.createTable('trip_ready', (t) => {
    tripPerson(t)
    t.string('answer', 10).notNullable() // YES | PROBLEM
    t.string('note', 160).nullable()
    made(t, knex)
  })
  await knex.schema.createTable('trip_seats', (t) => {
    tripPerson(t)
    t.bigInteger('booking_id').unsigned().notNullable().references('bookings.id').onDelete('CASCADE')
    t.integer('seat').notNullable() // 1 is next to the driver
    made(t, knex)
    t.unique(['booking_id', 'seat'])
  })
  await knex.schema.createTable('trip_front_asks', (t) => { tripPerson(t); made(t, knex) })
  await knex.schema.alterTable('trips', (t) => {
    t.datetime('dates_asked_at').nullable()
    t.datetime('ready_asked_at').nullable()
    t.datetime('ready_told_at').nullable()
  })
  await knex.schema.alterTable('help_loads', (t) => t.integer('version').notNullable().defaultTo(1)) // 2: with fuel, toilets and cafes
}
export async function down(knex) {
  await knex.schema.alterTable('help_loads', (t) => t.dropColumns('version'))
  await knex.schema.alterTable('trips', (t) => t.dropColumns('dates_asked_at', 'ready_asked_at', 'ready_told_at'))
  for (const t of ['trip_front_asks', 'trip_seats', 'trip_ready', 'trip_free_days']) await knex.schema.dropTableIfExists(t)
}
