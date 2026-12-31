// Offers from tour guides, a guide's note to the group, shared expenses and the packing list.
// Only adds tables and one column.
export async function up(knex) {
  await knex.schema.alterTable('bookings', (t) => t.string('partner_note', 1000).nullable())

  await knex.schema.createTable('guide_offers', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.bigInteger('listing_id').unsigned().notNullable().references('listings.id')
    t.bigInteger('item_id').unsigned().notNullable().references('listing_items.id')
    t.bigInteger('guide_id').unsigned().notNullable().references('users.id')
    t.decimal('price', 12, 2).notNullable()
    t.date('date_from').notNullable()
    t.date('date_to').notNullable()
    t.string('note', 500).nullable()
    t.datetime('valid_until').notNullable()
    t.string('status', 12).notNullable().defaultTo('OPEN') // OPEN | ACCEPTED | WITHDRAWN | EXPIRED
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('trip_expenses', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.bigInteger('paid_by').unsigned().notNullable().references('users.id')
    t.bigInteger('added_by').unsigned().notNullable().references('users.id')
    t.string('kind', 12).notNullable().defaultTo('EXPENSE') // EXPENSE | PAYBACK (one person gives money to another)
    t.string('category', 12).notNullable().defaultTo('OTHER')
    t.string('title', 80).notNullable()
    t.decimal('amount', 12, 2).notNullable()
    t.json('shared_with').notNullable() // user ids
    t.datetime('removed_at').nullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })

  await knex.schema.createTable('trip_items', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.string('name', 60).notNullable()
    t.bigInteger('added_by').unsigned().notNullable().references('users.id')
    t.bigInteger('brought_by').unsigned().nullable().references('users.id')
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

export async function down(knex) {
  for (const t of ['trip_items', 'trip_expenses', 'guide_offers']) await knex.schema.dropTableIfExists(t)
  await knex.schema.alterTable('bookings', (t) => t.dropColumns('partner_note'))
}
