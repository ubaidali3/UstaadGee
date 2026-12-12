import { RepairRequest, Booking, Warranty, User } from '../models/index.js';
import { CATEGORY_SLUGS, legacyToSlug } from '../config/categories.js';

/**
 * Idempotent data migration, safe to run on every start. Never deletes anything:
 *  - old category names -> fixed slugs (original kept in `legacyCategory`)
 *  - users with only city/area get address.city/area filled (legacy fields stay)
 *  - technicians without a skill are marked `needs_selection` (their skill is NOT guessed)
 */
export async function runMigrations(log = console.log) {
  const out = { categories: 0, addresses: 0, techniciansNeedingSkill: 0 };
  for (const Model of [RepairRequest, Booking, Warranty]) {
    const names = (await Model.distinct('category')).filter(
      (c) => typeof c === 'string' && c && !CATEGORY_SLUGS.includes(c)
    );
    for (const name of names) {
      const set = { category: legacyToSlug(name) };
      if (Model !== Warranty) set.legacyCategory = name;
      const r = await Model.updateMany({ category: name }, { $set: set });
      out.categories += r.modifiedCount || 0;
    }
  }
  const legacy = await User.find({
    role: { $in: ['customer', 'technician'] },
    'address.city': { $exists: false },
    $or: [{ city: { $gt: '' } }, { area: { $gt: '' } }],
  })
    .select('city area')
    .lean();
  for (const u of legacy) {
    await User.updateOne(
      { _id: u._id },
      { $set: { 'address.city': u.city || '', 'address.area': u.area || '' } }
    );
    out.addresses++;
  }
  const techs = await User.updateMany(
    { role: 'technician', skillStatus: { $exists: false } },
    { $set: { skillStatus: 'needs_selection' } }
  );
  out.techniciansNeedingSkill = techs.modifiedCount || 0;
  if (out.categories || out.addresses || out.techniciansNeedingSkill)
    log('Migration applied:', JSON.stringify(out));
  return out;
}
