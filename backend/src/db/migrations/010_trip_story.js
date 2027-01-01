// The group's photos and the story page after a trip. Photos are kept in the database, small and without
// location data, because the free server loses its own files at every restart. Only adds tables.
export async function up(knex) {
  await knex.schema.createTable('trip_photos', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().references('trips.id').onDelete('CASCADE').index()
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.binary('image').notNullable() // JPEG
    t.integer('width').notNullable()
    t.integer('height').notNullable()
    t.integer('day').notNullable().defaultTo(1)
    t.string('caption', 120).nullable()
    t.boolean('in_story').notNullable().defaultTo(false) // the person who added it said yes
    t.bigInteger('kept_out_by').unsigned().nullable().references('users.id').onDelete('SET NULL') // someone in the photo said no
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  await knex.schema.createTable('trip_stories', (t) => {
    t.bigIncrements('id')
    t.bigInteger('trip_id').unsigned().notNullable().unique().references('trips.id').onDelete('CASCADE')
    t.string('token', 64).notNullable().unique() // a link people share on purpose, so the group can see it again
    t.string('intro', 600).nullable()
    t.boolean('open').notNullable().defaultTo(true)
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
}

export async function down(knex) {
  for (const t of ['trip_stories', 'trip_photos']) await knex.schema.dropTableIfExists(t)
}
