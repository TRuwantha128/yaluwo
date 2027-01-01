// What a traveller likes, and a photo of the bill next to a shared expense. Only adds.
export async function up(knex) {
  await knex.schema.alterTable('preferences', (t) => t.jsonb('interests').nullable())
  await knex.schema.alterTable('trip_expenses', (t) => t.binary('bill').nullable())
}
export async function down(knex) {
  await knex.schema.alterTable('preferences', (t) => t.dropColumn('interests'))
  await knex.schema.alterTable('trip_expenses', (t) => t.dropColumn('bill'))
}
