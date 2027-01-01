// Empty van deals, trip alerts, meeting point and pickups, access needs. Only adds.
const spot = (t, p) => {
  t.string(`${p}_name`, 120).notNullable()
  t.decimal(`${p}_lat`, 10, 7).notNullable()
  t.decimal(`${p}_lng`, 10, 7).notNullable()
}
export async function up(knex) {
  await knex.schema.createTable('van_deals', (t) => {
    t.bigIncrements('id')
    t.bigInteger('driver_id').unsigned().notNullable().references('users.id')
    t.bigInteger('vehicle_id').unsigned().notNullable().references('vehicles.id')
    spot(t, 'from')
    spot(t, 'to')
    t.date('date').notNullable().index()
    t.string('time', 5).notNullable()
    t.decimal('km', 8, 1).notNullable()
    t.integer('minutes').notNullable()
    t.decimal('price', 12, 2).notNullable() // the whole van
    t.decimal('normal_price', 12, 2).notNullable()
    t.string('note', 200).nullable()
    t.string('status', 12).notNullable().defaultTo('OPEN') // OPEN | TAKEN | WITHDRAWN
    t.bigInteger('trip_id').unsigned().nullable().references('trips.id')
    t.bigInteger('source_booking_id').unsigned().nullable().references('bookings.id') // the job that leaves the van there
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  // One van makes one empty return a day
  await knex.raw("CREATE UNIQUE INDEX van_deals_one_a_day ON van_deals (vehicle_id, date) WHERE status IN ('OPEN', 'TAKEN')")

  await knex.schema.createTable('trip_alerts', (t) => {
    t.bigIncrements('id')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE').index()
    t.string('place', 80).nullable()
    t.decimal('lat', 10, 7).nullable()
    t.decimal('lng', 10, 7).nullable()
    t.string('month', 7).nullable()
    t.decimal('max_price', 12, 2).nullable()
    t.string('tag', 30).nullable()
    t.string('access', 20).nullable()
    t.boolean('women').notNullable().defaultTo(false)
    t.boolean('email').notNullable().defaultTo(false)
    t.integer('found').notNullable().defaultTo(0)
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('trip_pickups', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.string('name', 120).notNullable()
    t.decimal('lat', 10, 7).notNullable()
    t.decimal('lng', 10, 7).notNullable()
    t.decimal('extra_km', 6, 1).notNullable()
    t.integer('minutes').notNullable() // from the meeting point
    t.string('status', 8).notNullable().defaultTo('ASKED') // ASKED | YES | NO
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
    t.unique(['trip_id', 'user_id'])
  })

  await knex.schema.alterTable('trips', (t) => {
    t.string('start_time', 5).nullable()
    t.string('meet_place', 120).nullable()
    t.jsonb('access').nullable()
    t.bigInteger('deal_id').unsigned().nullable()
  })
  await knex.schema.alterTable('vehicles', (t) => { t.jsonb('access').nullable() })
}
export async function down(knex) {
  await knex.schema.alterTable('vehicles', (t) => t.dropColumn('access'))
  await knex.schema.alterTable('trips', (t) => t.dropColumns('start_time', 'meet_place', 'access', 'deal_id'))
  for (const t of ['trip_pickups', 'trip_alerts', 'van_deals']) await knex.schema.dropTableIfExists(t)
}
