// Starting values from the workflow (section 26). They are loaded into the
// settings tables once; after that the admin changes them in the console.
// [key, group, value, unit, label, min, max]
export const DEFAULT_SETTINGS = [
  // Platform fees (owner step-up, 30 days notice)
  ['fees.booking_fee_pct', 'fees', 5, '%', 'Booking fee paid by each traveller', 0, 30],
  ['fees.commission_pct', 'fees', 10, '%', 'Commission taken from partners', 0, 40],
  ['fees.tip_commission_pct', 'fees', 0, '%', 'Commission on tips', 0, 30],

  // Rate-card rules (owner step-up, 7 days notice)
  ['rates.band_min_pct', 'rates', 70, '%', "Lowest a partner's own rate may be (of the rate card)", 10, 100],
  ['rates.band_max_pct', 'rates', 130, '%', "Highest a partner's own rate may be (of the rate card)", 100, 300],
  ['rates.flexible_daily_km', 'rates', 150, 'km', 'Daily km allowance on flexible routes', 10, 1000],
  ['rates.fuel_advance_pct', 'rates', 30, '%', "Share of the transport booking paid after day-1 check-in", 0, 80],

  // Trips
  ['trips.min_days_ahead', 'deadlines', 5, 'days', 'Earliest start date from today', 1, 60],
  ['trips.min_group', 'deadlines', 2, 'people', 'Smallest group (including the organiser)', 2, 10],
  ['trips.max_group', 'deadlines', 30, 'people', 'Largest group (including the organiser)', 2, 60],
  ['trips.join_request_hours', 'deadlines', 72, 'hours', 'Organiser must answer a join request within', 1, 240],
  ['trips.complete_days_before', 'deadlines', 3, 'days', 'Booking and payment must be done this many days before the start', 1, 30],
  ['trips.reminder_days', 'deadlines', [7, 4], 'days', 'Remind the organiser this many days before the start', null, null],
  ['trips.listing_deposit', 'deadlines', 1000, 'Rs', "Listing deposit for an unverified organiser's first trip", 0, 20000],
  ['trips.change_confirm_hours', 'deadlines', 24, 'hours', 'People affected by a change confirm (or a reopened seat stays open) for', 1, 96],
  ['trips.report_hide_count', 'deadlines', 3, 'reports', 'Hide a trip from the board after this many reports', 1, 20],

  // Partners
  ['partners.reply_hours', 'deadlines', 24, 'hours', 'Partner must accept or decline a request within', 1, 96],
  ['partners.offer_valid_hours', 'deadlines', 48, 'hours', 'A driver offer is valid for', 1, 168],
  ['partners.driver_radius_km', 'deadlines', 30, 'km', 'Drivers shown within this distance of the start', 5, 300],
  ['partners.min_drivers_for_average', 'deadlines', 3, 'drivers', 'Show the average price only with at least', 1, 20],

  // Driving warnings
  ['driving.leg_warn_hours', 'deadlines', 6, 'hours', 'Suggest a stop when one leg is longer than', 1, 24],
  ['driving.day_warn_hours', 'deadlines', 10, 'hours', 'Warn when a day has more driving than', 1, 24],

  // Money
  ['money.payment_window_hours', 'deadlines', 48, 'hours', 'Each member has this long to pay', 1, 240],
  ['money.payment_reminder_hours', 'deadlines', [24, 4], 'hours', 'Payment reminders before the deadline', null, null],
  ['money.slip_min_days_ahead', 'deadlines', 5, 'days', 'Bank transfer only for trips starting at least', 1, 60],
  ['money.slip_reject_working_days', 'deadlines', 3, 'working days', 'Reject a slip if no money arrives within', 1, 15],
  ['money.payhere_settlement_working_days', 'deadlines', 2, 'working days', 'PayHere pays Yaluwo after (T+n)', 0, 10],
  ['money.payout_ready_hours', 'deadlines', 24, 'hours', 'Payouts become Ready this long after the trip', 0, 240],
  ['money.stepup_limit', 'money_safety', 100000, 'Rs', 'Payout batches above this need a step-up confirmation', 0, 10000000],
  ['money.bank_change_hold_hours', 'money_safety', 48, 'hours', 'Payouts paused after a bank account change', 0, 240],
  ['money.password_reset_hold_hours', 'money_safety', 24, 'hours', 'Payouts paused after a password reset', 0, 240],

  // Cancellations (section 15)
  ['cancel.member_full_days', 'deadlines', 7, 'days', 'Member cancels this many days before or more: share refunded, fee kept', 1, 60],
  ['cancel.member_half_days', 'deadlines', 3, 'days', 'Member cancels from this many days before: partial refund', 0, 60],
  ['cancel.member_half_pct', 'deadlines', 50, '%', 'Partial refund for a late member cancellation', 0, 100],

  // Quality
  ['quality.dispute_window_hours', 'deadlines', 24, 'hours', 'Disputes can be opened until this long after the trip', 1, 240],
  ['quality.dispute_partner_hours', 'deadlines', 24, 'hours', 'Partner replies to a dispute within', 1, 240],
  ['quality.dispute_admin_hours', 'deadlines', 72, 'hours', 'Admin decides a dispute within', 1, 240],
  ['quality.review_window_days', 'deadlines', 14, 'days', 'Review window after a trip', 1, 60],
  ['quality.review_reminder_day', 'deadlines', 7, 'day', 'Review reminder on day', 1, 60],
  ['quality.badge_min_reviews', 'quality', 5, 'reviews', 'Reviews needed for a badge or a suspension', 1, 100],
  ['quality.badge_min_avg', 'quality', 4.5, 'stars', 'Average above which a badge is earned', 1, 5],
  ['quality.suspend_max_avg', 'quality', 2.5, 'stars', 'Average below which the account is suspended for review', 1, 5],
  ['quality.strike_limit', 'quality', 3, 'strikes', 'Strikes that flag a partner for review', 1, 20],
  ['quality.strike_months', 'quality', 6, 'months', 'Strikes are counted over', 1, 36],

  // Accounts
  ['accounts.otp_minutes', 'deadlines', 5, 'minutes', 'Login and sign-up codes expire after', 1, 30],
  ['accounts.otp_per_hour', 'deadlines', 3, 'codes', 'Codes that can be requested per hour', 1, 20],
  ['accounts.password_min', 'deadlines', 10, 'characters', 'Shortest password', 8, 64],
  ['accounts.admin_password_min', 'deadlines', 14, 'characters', 'Shortest admin and staff password', 12, 64],
  ['accounts.reset_link_minutes', 'deadlines', 30, 'minutes', 'Password reset link lasts', 5, 240],
  ['accounts.lockout_tries', 'deadlines', 5, 'tries', 'Failed logins before the account is locked for a while', 3, 20],
  ['accounts.lockout_minutes', 'deadlines', 15, 'minutes', 'Lock time after too many failed logins', 1, 1440],
  ['accounts.admin_idle_minutes', 'deadlines', 30, 'minutes', 'Admin sessions end after this long idle', 5, 240],
  ['accounts.verification_hours', 'deadlines', 24, 'hours', 'Verifications are decided within', 1, 240],
  ['accounts.min_age', 'deadlines', 18, 'years', 'Minimum age', 16, 25],

  // Where travellers send bank transfers (owner only; shown to payers in full)
  ['bank.transfer_account', 'money_safety', { bank: 'Set in admin settings', branch: '', accountName: 'Yaluwo (Pvt) Ltd', accountNumber: '' }, null, 'Yaluwo bank account for transfers and deposit slips', null, null],
  ['safety.second_phone', 'money_safety', '', null, 'Second trusted phone for SOS alerts', null, null],

  // Notice periods for changes (section 24)
  ['settings.notice_fees_days', 'settings', 30, 'days', 'Notice before a fee change applies', 0, 120],
  ['settings.notice_rates_days', 'settings', 7, 'days', 'Notice before a rate card applies', 0, 60],
]

// Vehicle types and the first rate card (section 9 example amounts)
export const VEHICLE_TYPES = [
  // code, name, max passengers, licence class, self-drive, rate per km, day minimum, flexible daily, self-drive day, self-drive deposit
  ['TUKTUK', 'Tuk-tuk', 3, 'B1', true, 70, 6000, 7500, 4500, 15000],
  ['CAR', 'Car', 4, 'B', true, 100, 12000, 14000, 8000, 30000],
  ['VAN', 'Van', 10, 'B', true, 120, 15000, 17000, 12000, 40000],
  ['SUV', 'SUV or jeep', 5, 'B', true, 150, 18000, 21000, 14000, 50000],
  ['MINICOACH', 'Mini coach', 25, 'D1', false, 220, 28000, 32000, null, null],
]
export const RATE_DEFAULTS = { driverAllowance: 2500, emptyReturnPct: 50, dailyKm: 150, selfdriveKm: 100 }

export const LOOKUPS = {
  TRIP_TAG: ['Hiking', 'Beach', 'Culture', 'Food', 'Surf', 'Wildlife', 'Nightlife', 'Relaxed', 'Adventure', 'Budget', 'Photography', 'Train ride'],
  LANGUAGE: ['English', 'Sinhala', 'Tamil', 'German', 'French', 'Chinese', 'Japanese', 'Russian', 'Hindi'],
  REPORT_REASON: ['Scam or fake details', 'Harassment', 'Asked to pay outside Yaluwo', 'Unsafe behaviour', 'Inappropriate content', 'Other'],
  CANCEL_REASON: ['Change of plans', 'Health', 'Weather', 'Group problem', 'Other'],
  VEHICLE_PHOTO_ANGLE: ['Front', 'Back', 'Left side', 'Right side', 'Front seats', 'Back seats', 'Luggage space'],
  BANK: ['Bank of Ceylon', "People's Bank", 'Commercial Bank', 'Hatton National Bank', 'Sampath Bank', 'Seylan Bank', 'National Savings Bank', 'Nations Trust Bank', 'DFCC Bank', 'NDB Bank', 'Pan Asia Bank', 'Union Bank'],
}

export const LEGAL_PAGES = [
  ['terms', 'Terms of use', true],
  ['privacy', 'Privacy notice', true],
  ['cancellation', 'Cancellation and refund policy', false],
  ['community', 'Community guidelines', true],
  ['partner-agreement', 'Partner agreement', false],
]

// Added by migration 007 (not in DEFAULT_SETTINGS: databases made before it already ran 005)
export const NEW_SETTINGS = [
  ['accounts.login_code', 'deadlines', 1, 'on/off', 'Send a code when someone logs in on a new device (1 = on, 0 = off)', 0, 1],
  ['accounts.trusted_device_days', 'deadlines', 30, 'days', 'A device that entered a login code is trusted for', 0, 180],
  ['accounts.auto_approve_match', 'deadlines', 1, 'on/off', 'Approve an NIC without staff when every automatic check passes (1 = on, 0 = staff decide all)', 0, 1],
  ['accounts.face_match_pass', 'deadlines', 80, '%', 'Face match needed for automatic approval', 70, 99],
  ['accounts.face_match_fail', 'deadlines', 50, '%', 'Below this the faces are marked as different', 10, 69],
  ['accounts.id_keep_months', 'deadlines', 12, 'months', 'ID photos are deleted this long after an account closes', 1, 60],
  ['partners.stay_radius_km', 'deadlines', 10, 'km', 'Hotels shown within this distance of a stop', 1, 100],
  ['partners.meal_radius_km', 'deadlines', 5, 'km', 'Restaurants shown within this distance of a stop', 1, 100],
  ['partners.activity_radius_km', 'deadlines', 25, 'km', 'Activities and guides shown within this distance of a stop', 1, 200],
  ['support.urgent_minutes', 'deadlines', 15, 'minutes', 'First reply to an urgent ticket', 1, 240],
  ['support.high_hours', 'deadlines', 4, 'hours', 'First reply to a payment ticket', 1, 48],
  ['support.normal_hours', 'deadlines', 24, 'hours', 'First reply to other tickets', 1, 168],
  ['staff.invite_hours', 'deadlines', 48, 'hours', 'A staff invitation lasts', 1, 168],
]

export const HELP_ARTICLES = [
  ['codes', 'I did not get my code', 'Codes arrive within a minute and last 5 minutes.\n\n- Check the spam or promotions folder for the email.\n- Check that the mobile number is right and your phone has signal.\n- You can ask for 3 codes an hour. Only the newest code works.\n\nYaluwo staff never ask for your code. Do not share it with anyone.'],
  ['id-check', 'How the ID check works', 'The camera takes your face straight on, then with your head turned each way, then both sides of your ID.\n\nThe system compares your face with the photo on your ID and reads the number on the card. If everything clearly matches, you are verified in about a minute.\n\nIf the photo on your ID is old or something could not be read, a person on the Yaluwo team checks it, normally within 24 hours. This is common and does not count against you.'],
  ['id-old-photo', 'My ID photo is old and I look different', 'That is fine. When the automatic check is not sure, your photos go to a person on the team. You do not need to do anything. You will get an email with the decision.'],
  ['paying', 'How paying works', 'Each person pays only their own share, to Yaluwo. Pay by card, wallet or bank transfer from the trip page before the deadline.\n\nNever pay a member or a driver directly for a booked service. Payments outside Yaluwo are not protected.'],
  ['refunds', 'Cancelling and refunds', 'Open the trip and choose Cancel my seat. You see the exact refund before you confirm.\n\nCard refunds take several working days, set by your bank.'],
  ['safety', 'Staying safe on a trip', 'Check in at the first pickup. The SOS button on the trip page tells your group and Yaluwo where you are.\n\nIn an emergency call Police 119 or Suwa Seriya ambulance 1990 first.'],
  ['partners', 'When do partners get paid?', 'Your payout becomes Ready 24 hours after the trip ends, when the money has reached the bank and there is no open dispute. You need two-step login and an approved bank account.'],
]
