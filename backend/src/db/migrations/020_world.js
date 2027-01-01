// "Bring Yaluwo to my country": one vote for each person. Only adds a table.
export async function up(knex) {
  await knex.schema.createTable('country_votes', (t) => {
    t.bigInteger('user_id').unsigned().primary().references('users.id').onDelete('CASCADE')
    t.string('country', 2).notNullable().index()
    t.string('role', 12).notNullable() // TRAVELLER | DRIVER | GUIDE | HOST: what they would do there
    t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  })
}
export async function down(knex) {
  await knex.schema.dropTableIfExists('country_votes')
}
