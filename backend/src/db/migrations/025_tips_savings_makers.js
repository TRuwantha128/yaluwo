// Tips of travellers for a place, a saving goal of a group (only numbers, no money is held), and reports about tips.
// Village and craft hosts are ordinary listings with the kind MAKER, so they need no table.
const TYPES = ['USER', 'TRIP', 'VEHICLE', 'REVIEW', 'MESSAGE', 'LISTING']
const allow = async (knex, list) => {
  await knex.raw('ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_target_type_check')
  await knex.raw(`ALTER TABLE reports ADD CONSTRAINT reports_target_type_check CHECK (target_type IN (${list.map((x) => `'${x}'`).join(', ')}))`)
}
export async function up(knex) {
  await knex.schema.createTable('place_tips', (t) => {
    t.bigIncrements('id')
    t.string('place_ref', 60).notNullable()
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.string('text', 200).notNullable()
    t.string('month', 7).notNullable() // when they were there: 2027-01
    t.boolean('hidden').notNullable().defaultTo(false)
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
    t.unique(['place_ref', 'user_id'])
  })
  await knex.schema.createTable('trip_goals', (t) => {
    t.bigInteger('trip_id').unsigned().primary().references('trips.id').onDelete('CASCADE')
    t.integer('amount').notNullable() // rupees for each person
    t.date('due').notNullable()
    t.datetime('reminded_at').nullable()
  })
  await knex.schema.createTable('trip_saved', (t) => {
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.integer('amount').notNullable()
    t.primary(['trip_id', 'user_id'])
  })
  await allow(knex, [...TYPES, 'TIP'])
}
export async function down(knex) {
  await knex('reports').where({ target_type: 'TIP' }).del()
  await allow(knex, TYPES)
  for (const t of ['trip_saved', 'trip_goals', 'place_tips']) await knex.schema.dropTable(t)
}
