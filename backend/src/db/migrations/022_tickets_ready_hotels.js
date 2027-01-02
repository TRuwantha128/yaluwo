// Test tickets, a flight that is late, the check before flying, hotels of a trip abroad, and what it costs. Only adds.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
const ref = (t, col, to, nullable = false) => { const c = t.bigInteger(col).unsigned().references(`${to}.id`).onDelete(nullable ? 'SET NULL' : 'CASCADE'); return nullable ? c.nullable() : c.notNullable() }
export async function up(knex) {
  await knex.schema.createTable('tickets', (t) => {
    t.bigIncrements('id')
    t.string('ref', 8).notNullable().unique()
    ref(t, 'user_id', 'users').index()
    ref(t, 'trip_id', 'trips', true)
    t.string('seller', 20).notNullable() // TEST: nothing was bought. A real seller gets its own name here.
    t.jsonb('flights').notNullable()
    t.jsonb('passengers').notNullable() // only names
    t.integer('bags').notNullable().defaultTo(0)
    t.integer('total').notNullable()
    t.string('status', 10).notNullable().defaultTo('BOOKED') // BOOKED | CANCELLED
    made(t, knex)
  })
  await knex.schema.alterTable('trip_flights', (t) => {
    ref(t, 'ticket_id', 'tickets', true)
    t.boolean('test').notNullable().defaultTo(false)
    t.string('new_lands_local', 16).nullable() // the plane is late, or the airline changed the time
    t.datetime('new_lands_at').nullable()
    ref(t, 'late_by', 'users', true)
  })
  await knex.schema.createTable('trip_fly_ready', (t) => {
    ref(t, 'trip_id', 'trips')
    ref(t, 'user_id', 'users')
    for (const k of ['passport', 'visa', 'insurance']) t.boolean(k).notNullable().defaultTo(false)
    made(t, knex)
    t.primary(['trip_id', 'user_id'])
  })
  await knex.schema.createTable('trip_hotels', (t) => {
    t.bigIncrements('id')
    ref(t, 'trip_id', 'trips').index()
    ref(t, 'added_by', 'users')
    t.string('stop', 120).notNullable() // the name of the stop
    t.string('name', 120).notNullable()
    t.string('url', 600).nullable()
    t.integer('price').nullable() // about, in rupees, for one person and all nights at this stop
    made(t, knex)
  })
  await knex.schema.createTable('trip_hotel_people', (t) => {
    ref(t, 'hotel_id', 'trip_hotels')
    ref(t, 'user_id', 'users')
    t.string('state', 8).notNullable() // LIKE | BOOKED
    t.primary(['hotel_id', 'user_id'])
  })
  await knex.schema.alterTable('trips', (t) => t.jsonb('away_costs').nullable())
}
export async function down(knex) {
  await knex.schema.alterTable('trips', (t) => t.dropColumn('away_costs'))
  await knex.schema.alterTable('trip_flights', (t) => { for (const c of ['ticket_id', 'test', 'new_lands_local', 'new_lands_at', 'late_by']) t.dropColumn(c) })
  for (const t of ['trip_hotel_people', 'trip_hotels', 'trip_fly_ready', 'tickets']) await knex.schema.dropTableIfExists(t)
}
