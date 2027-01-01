// "Back at the van", who eats what, who shares a room, and exchange rates. Only adds.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
const person = (t, name = 'user_id') => t.bigInteger(name).unsigned().notNullable().references('users.id').onDelete('CASCADE')
const trip = (t) => t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
export async function up(knex) {
  await knex.schema.createTable('trip_gathers', (t) => {
    t.bigIncrements('id')
    trip(t)
    person(t, 'set_by')
    t.string('place', 120).notNullable()
    t.datetime('at').notNullable().index()
    t.boolean('over').notNullable().defaultTo(false)
    t.datetime('reminded_at').nullable()
    t.datetime('missing_told_at').nullable()
    made(t, knex)
  })
  await knex.schema.createTable('trip_gather_here', (t) => {
    t.bigInteger('gather_id').unsigned().notNullable().references('trip_gathers.id').onDelete('CASCADE')
    person(t)
    made(t, knex)
    t.primary(['gather_id', 'user_id'])
  })
  // Food can say something about health or religion: it goes 30 days after the trip
  await knex.schema.createTable('trip_meals', (t) => {
    trip(t)
    person(t)
    t.jsonb('diets').notNullable()
    t.string('note', 160).nullable()
    made(t, knex)
    t.primary(['trip_id', 'user_id'])
  })
  await knex.schema.createTable('trip_rooms', (t) => {
    t.bigIncrements('id')
    trip(t)
    t.integer('beds').notNullable()
    made(t, knex)
  })
  await knex.schema.createTable('trip_room_people', (t) => {
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    person(t)
    t.bigInteger('room_id').unsigned().notNullable().references('trip_rooms.id').onDelete('CASCADE').index()
    t.boolean('inside').notNullable().defaultTo(false) // false: asked, and the others have not all said yes
    t.jsonb('yes').notNullable() // who said yes
    made(t, knex)
    t.primary(['trip_id', 'user_id']) // one room, or one question, at a time
  })
  await knex.schema.createTable('fx_rates', (t) => {
    t.bigIncrements('id')
    t.jsonb('rates').nullable() // for one rupee; empty: that try failed
    t.datetime('rate_time').nullable()
    made(t, knex)
  })
}
export async function down(knex) {
  for (const t of ['fx_rates', 'trip_room_people', 'trip_rooms', 'trip_meals', 'trip_gather_here', 'trip_gathers']) await knex.schema.dropTableIfExists(t)
}
