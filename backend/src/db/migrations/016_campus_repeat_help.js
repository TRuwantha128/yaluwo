// Student groups, trips that repeat, and the list of hospitals, police stations and pharmacies. Only adds.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
export async function up(knex) {
  // Which university, until when. The address itself is not kept: only a fingerprint, so one address fits one account.
  await knex.schema.createTable('campus_members', (t) => {
    t.bigInteger('user_id').unsigned().primary().references('users.id').onDelete('CASCADE')
    t.string('campus', 20).notNullable().index()
    t.string('email_mark', 64).notNullable().unique()
    t.datetime('until').notNullable()
    made(t, knex)
  })
  await knex.schema.createTable('trip_repeats', (t) => {
    t.bigIncrements('id')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE').index()
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.string('every', 10).notNullable() // WEEK | TWO_WEEKS | MONTH
    t.date('first_date').notNullable()
    t.integer('times').notNullable()
    t.integer('made').notNullable().defaultTo(0)
    t.boolean('active').notNullable().defaultTo(true)
    t.string('stopped', 120).nullable()
    made(t, knex)
  })
  await knex.schema.alterTable('trips', (t) => {
    t.string('campus', 20).nullable().index()
    t.bigInteger('repeat_id').unsigned().nullable().references('trip_repeats.id').onDelete('SET NULL')
  })
  await knex.schema.createTable('help_places', (t) => {
    t.string('id', 30).primary() // the number on OpenStreetMap
    t.string('kind', 10).notNullable() // HOSPITAL | POLICE | PHARMACY
    t.string('name', 160).nullable()
    t.string('name_si', 160).nullable()
    t.string('name_ta', 160).nullable()
    t.string('phone', 30).nullable()
    t.boolean('always').notNullable().defaultTo(false) // open day and night
    t.double('lat').notNullable()
    t.double('lng').notNullable()
    t.index(['kind', 'lat', 'lng'])
  })
  await knex.schema.createTable('help_loads', (t) => {
    t.bigIncrements('id')
    t.boolean('ok').notNullable()
    t.integer('places').notNullable().defaultTo(0)
    t.string('note', 200).nullable()
    made(t, knex)
  })
}
export async function down(knex) {
  await knex.schema.alterTable('trips', (t) => t.dropColumns('campus', 'repeat_id'))
  for (const t of ['help_loads', 'help_places', 'trip_repeats', 'campus_members']) await knex.schema.dropTableIfExists(t)
}
