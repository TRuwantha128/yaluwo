// An expense in other money: what was paid, in which money, and the rate that was used. Only adds.
export async function up(knex) {
  await knex.schema.alterTable('trip_expenses', (t) => {
    t.string('currency', 3).nullable() // empty: rupees
    t.decimal('paid_amount', 16, 2).nullable()
  })
}
export async function down(knex) {
  await knex.schema.alterTable('trip_expenses', (t) => { t.dropColumn('currency'); t.dropColumn('paid_amount') })
}
