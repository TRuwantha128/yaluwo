// Trips in other countries, flights, airport arrivals, and the kept lists of places. Only adds.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
const ref = (t, col, to, nullable = false) => { const c = t.bigInteger(col).unsigned().references(`${to}.id`).onDelete(nullable ? 'SET NULL' : 'CASCADE'); return nullable ? c.nullable() : c.notNullable() }
export async function up(knex) {
  await knex.schema.alterTable('trips', (t) => {
    t.string('country', 2).notNullable().defaultTo('LK').index()
  })
  // A flight that somebody found. The group looks at the list, and each person takes one for each way.
  await knex.schema.createTable('trip_flights', (t) => {
    t.bigIncrements('id')
    ref(t, 'trip_id', 'trips').index()
    ref(t, 'added_by', 'users')
    t.string('way', 4).notNullable() // OUT | HOME
    t.string('numbers', 40).notNullable() // "UL 470" or "SQ 469, SQ 12"
    t.string('from_air', 3).notNullable()
    t.string('to_air', 3).notNullable()
    t.string('leaves_local', 16).notNullable() // 2027-05-03T22:10, the clock at that airport
    t.string('lands_local', 16).notNullable()
    t.datetime('leaves_at').notNullable()
    t.datetime('lands_at').notNullable()
    t.integer('price').nullable() // about, in rupees, for one person
    made(t, knex)
  })
  await knex.schema.createTable('trip_flyers', (t) => {
    ref(t, 'trip_id', 'trips')
    ref(t, 'user_id', 'users')
    t.string('way', 4).notNullable()
    ref(t, 'flight_id', 'trip_flights', true)
    t.string('state', 8).notNullable() // WANT | BOOKED | NONE (lives there, comes another way)
    made(t, knex)
    t.primary(['trip_id', 'user_id', 'way'])
  })
  // "I land in Colombo at 06:40 and go to Ella": only to find people for one van
  await knex.schema.createTable('airport_arrivals', (t) => {
    t.bigIncrements('id')
    ref(t, 'user_id', 'users')
    t.string('airport', 3).notNullable()
    t.datetime('lands_at').notNullable().index()
    t.string('flight_no', 10).nullable()
    t.string('place_name', 120).notNullable()
    t.string('place_ref', 60).nullable()
    t.decimal('lat', 10, 7).notNullable()
    t.decimal('lng', 10, 7).notNullable()
    t.integer('people').notNullable().defaultTo(1)
    ref(t, 'trip_id', 'trips', true)
    made(t, knex)
    t.unique(['user_id', 'lands_at'])
  })
  await knex.schema.createTable('world_places', (t) => {
    t.string('country', 2).primary()
    t.jsonb('places').notNullable()
    t.datetime('loaded_at').notNullable()
  })
}
export async function down(knex) {
  for (const t of ['world_places', 'airport_arrivals', 'trip_flyers', 'trip_flights']) await knex.schema.dropTableIfExists(t)
  await knex.schema.alterTable('trips', (t) => t.dropColumn('country'))
}
