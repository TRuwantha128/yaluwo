// Languages that people add and translate together. Only adds.
const made = (t, knex) => t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
const user = (t, col = 'user_id') => t.bigInteger(col).unsigned().notNullable().references('users.id').onDelete('CASCADE')
export async function up(knex) {
  await knex.schema.createTable('languages', (t) => {
    t.string('code', 20).primary() // fr, pt, or x-vedda for a language without a code
    t.string('name', 40).notNullable() // in its own letters
    t.string('name_en', 40).notNullable()
    t.boolean('rtl').notNullable().defaultTo(false)
    t.boolean('built_in').notNullable().defaultTo(false) // its words come with the website
    t.boolean('on').notNullable().defaultTo(false)
    t.bigInteger('created_by').unsigned().nullable().references('users.id').onDelete('SET NULL')
    made(t, knex)
  })
  await knex('languages').insert([['si', 'සිංහල', 'Sinhala'], ['ta', 'தமிழ்', 'Tamil'], ['de', 'Deutsch', 'German']].map(([code, name, name_en]) => ({ code, name, name_en, built_in: true, on: true })))
  await knex.schema.createTable('translations', (t) => {
    t.bigIncrements('id')
    t.string('lang', 20).notNullable().references('languages.code').onDelete('CASCADE')
    t.string('word', 12).notNullable() // the id in src/data/words.json
    t.text('text').notNullable()
    user(t)
    t.string('state', 10).notNullable().defaultTo('WAIT') // WAIT | LIVE | OLD | NO
    t.datetime('changed_at').notNullable().defaultTo(knex.fn.now())
    made(t, knex)
    t.unique(['lang', 'word', 'user_id'])
    t.index(['lang', 'state'])
  })
  // One text at a time is on the website
  await knex.raw("CREATE UNIQUE INDEX translations_one_live ON translations (lang, word) WHERE state = 'LIVE'")
  await knex.schema.createTable('translation_votes', (t) => {
    t.bigInteger('translation_id').unsigned().notNullable().references('translations.id').onDelete('CASCADE')
    user(t)
    t.boolean('good').notNullable()
    t.primary(['translation_id', 'user_id'])
  })
  // People the team trusts with one language: their word counts alone, also for safety and money
  await knex.schema.createTable('language_leads', (t) => {
    t.string('lang', 20).notNullable().references('languages.code').onDelete('CASCADE')
    user(t)
    made(t, knex)
    t.primary(['lang', 'user_id'])
  })
}
export async function down(knex) {
  for (const t of ['language_leads', 'translation_votes', 'translations', 'languages']) await knex.schema.dropTable(t)
}
