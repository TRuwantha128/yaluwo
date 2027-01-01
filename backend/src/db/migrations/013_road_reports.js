// Road problems that travellers report (flood, landslide, closed road). Only adds tables.
export async function up(knex) {
  await knex.schema.createTable('road_reports', (t) => {
    t.bigIncrements('id')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.string('kind', 12).notNullable()
    t.decimal('lat', 10, 6).notNullable()
    t.decimal('lng', 10, 6).notNullable()
    t.string('place', 80).notNullable()
    t.string('note', 160).nullable()
    t.datetime('expires_at').notNullable().index()
    t.datetime('cleared_at').nullable()
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
  await knex.schema.createTable('road_report_votes', (t) => {
    t.bigInteger('report_id').unsigned().notNullable().references('road_reports.id').onDelete('CASCADE')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.boolean('still').notNullable()
    t.primary(['report_id', 'user_id'])
  })
}
export async function down(knex) {
  for (const t of ['road_report_votes', 'road_reports']) await knex.schema.dropTableIfExists(t)
}
