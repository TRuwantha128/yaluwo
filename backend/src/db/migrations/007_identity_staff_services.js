import { HELP_ARTICLES, NEW_SETTINGS } from '../defaults.js'

// Automatic ID checks, trusted devices, staff invitations, support tickets,
// and the partners besides drivers: hotels, restaurants, guides and activities.
const stamps = (t, knex) => {
  t.datetime('created_at').notNullable().defaultTo(knex.fn.now())
  t.datetime('updated_at').notNullable().defaultTo(knex.fn.now())
}

export async function up(knex) {
  await knex.schema.alterTable('verifications', (t) => {
    t.string('auto_status', 12).nullable().index() // QUEUED | RUNNING | DONE | FAILED
    t.string('auto_result', 12).nullable() // MATCH | REVIEW | MISMATCH
    t.integer('auto_tries').notNullable().defaultTo(0)
    t.datetime('auto_started_at').nullable()
    t.bigInteger('listing_id').unsigned().nullable()
  })

  // A 6-digit reset code may only be guessed a few times
  await knex.schema.alterTable('security_tokens', (t) => {
    t.integer('tries').notNullable().defaultTo(0)
  })

  await knex.schema.createTable('trusted_devices', (t) => {
    t.bigIncrements('id')
    t.bigInteger('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
    t.string('token_hash', 64).notNullable().unique()
    t.string('device', 255).nullable()
    t.datetime('expires_at').notNullable()
    stamps(t, knex)
  })

  await knex.schema.createTable('staff_invites', (t) => {
    t.bigIncrements('id')
    t.string('email', 190).notNullable()
    t.string('full_name', 120).notNullable()
    t.json('permissions').notNullable()
    t.string('token_hash', 64).notNullable().unique()
    t.text('totp_secret_enc').notNullable()
    t.bigInteger('invited_by').unsigned().notNullable().references('users.id')
    t.datetime('expires_at').notNullable()
    t.datetime('accepted_at').nullable()
    t.datetime('cancelled_at').nullable()
    stamps(t, knex)
  })

  await knex.schema.createTable('support_tickets', (t) => {
    t.bigIncrements('id')
    t.string('code', 24).notNullable().unique()
    t.bigInteger('user_id').unsigned().notNullable().references('users.id')
    t.bigInteger('thread_id').unsigned().notNullable().references('chat_threads.id')
    t.bigInteger('trip_id').unsigned().nullable()
    t.string('category', 20).notNullable()
    t.string('subject', 160).notNullable()
    t.string('priority', 10).notNullable() // URGENT | HIGH | NORMAL
    t.string('status', 12).notNullable().defaultTo('OPEN') // OPEN | WAITING | RESOLVED
    t.datetime('due_at').nullable()
    t.datetime('first_reply_at').nullable()
    t.datetime('resolved_at').nullable()
    t.integer('rating').nullable()
    stamps(t, knex)
    t.index(['status', 'due_at'])
  })

  await knex.schema.createTable('listings', (t) => {
    t.bigIncrements('id')
    t.bigInteger('owner_id').unsigned().notNullable().references('users.id')
    t.string('kind', 12).notNullable() // STAY | FOOD | GUIDE | ACTIVITY
    t.string('name', 120).notNullable()
    t.text('description').nullable()
    t.string('place_name', 120).notNullable()
    t.decimal('lat', 10, 7).notNullable()
    t.decimal('lng', 10, 7).notNullable()
    t.json('details').nullable() // guide type, languages, food tags, amenities, what to bring
    t.json('photo_keys').nullable()
    t.string('status', 12).notNullable().defaultTo('DRAFT') // DRAFT | PENDING | APPROVED | REJECTED | PAUSED
    t.string('reject_reason', 500).nullable()
    t.date('licence_expires').nullable()
    t.decimal('avg_rating', 3, 2).nullable()
    t.integer('review_count').notNullable().defaultTo(0)
    stamps(t, knex)
    t.index(['kind', 'status'])
    t.index(['owner_id'])
  })

  await knex.schema.createTable('listing_items', (t) => {
    t.bigIncrements('id')
    t.bigInteger('listing_id').unsigned().notNullable().references('listings.id').onDelete('CASCADE')
    t.string('name', 120).notNullable()
    t.string('description', 500).nullable()
    t.string('unit', 12).notNullable() // NIGHT | PERSON | GROUP | DAY
    t.decimal('price', 12, 2).notNullable()
    t.integer('capacity').notNullable().defaultTo(1) // people per room, table, jeep or guide
    t.integer('quantity').notNullable().defaultTo(1) // how many can be sold for the same date
    t.boolean('active').notNullable().defaultTo(true)
    stamps(t, knex)
  })

  await knex.schema.alterTable('bookings', (t) => {
    t.bigInteger('listing_id').unsigned().nullable().references('listings.id')
    t.date('date_from').nullable()
    t.date('date_to').nullable() // the day after the last night; same as date_from for one day
    t.integer('people').nullable()
    t.string('note', 500).nullable()
  })

  await knex.schema.createTable('booking_items', (t) => {
    t.bigIncrements('id')
    t.bigInteger('booking_id').unsigned().notNullable().references('bookings.id').onDelete('CASCADE')
    t.bigInteger('item_id').unsigned().notNullable().references('listing_items.id')
    t.string('name', 120).notNullable()
    t.integer('quantity').notNullable()
    t.decimal('amount', 12, 2).notNullable()
    stamps(t, knex)
  })

  const now = new Date()
  await knex('settings').insert(NEW_SETTINGS.map(([key, group, value, unit, label, min, max]) => ({ key, group, value: JSON.stringify(value), unit, label, min, max, effective_from: now, version: 1 })))
  await knex('content_pages').insert(HELP_ARTICLES.map(([slug, title, body]) => ({ slug: `help-${slug}`, title, body, version: 1, must_accept: false, published_at: now })))
}

export async function down(knex) {
  await knex('content_pages').where('slug', 'like', 'help-%').del()
  await knex('settings').whereIn('key', NEW_SETTINGS.map((s) => s[0])).del()
  await knex.schema.dropTableIfExists('booking_items')
  await knex.schema.alterTable('bookings', (t) => t.dropColumns('listing_id', 'date_from', 'date_to', 'people', 'note'))
  for (const t of ['listing_items', 'listings', 'support_tickets', 'staff_invites', 'trusted_devices']) await knex.schema.dropTableIfExists(t)
  await knex.schema.alterTable('security_tokens', (t) => t.dropColumns('tries'))
  await knex.schema.alterTable('verifications', (t) => t.dropColumns('auto_status', 'auto_result', 'auto_tries', 'auto_started_at', 'listing_id'))
}
