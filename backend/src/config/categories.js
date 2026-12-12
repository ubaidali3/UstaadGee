// The six fixed service categories. IDs (slugs) are the ONLY values ever stored for a technician's primarySkill
// and for a request/booking category. Never accept free-text categories.
// Keep in sync with frontend/src/lib.js (CATEGORIES).

export const CATEGORIES = {
  ac_repair: {
    label: 'AC Repair & Service',
    subtypes: {
      ac_installation: 'AC installation',
      ac_gas_charging: 'AC gas charging',
      ac_cooling_problems: 'Cooling problems',
      ac_maintenance: 'AC maintenance',
    },
  },
  electrical_work: {
    label: 'Electrical Work',
    subtypes: {
      electrical_wiring: 'Electrical wiring',
      switches_sockets: 'Switches and sockets',
      fan_repair: 'Fan repair',
      lights_faults: 'Lights and electrical faults',
    },
  },
  plumbing: {
    label: 'Plumbing',
    subtypes: {
      water_pipe_repair: 'Water pipe repair',
      tap_faucet_repair: 'Tap and faucet repair',
      water_leakage: 'Water leakage',
      drainage_bathroom: 'Drainage and bathroom fittings',
    },
  },
  refrigerator_repair: {
    label: 'Refrigerator & Freezer Repair',
    subtypes: {
      fridge_cooling_issues: 'Refrigerator cooling issues',
      compressor_problems: 'Compressor problems',
      gas_thermostat_issues: 'Gas and thermostat issues',
    },
  },
  washing_machine_repair: {
    label: 'Washing Machine Repair',
    subtypes: {
      wm_motor_problems: 'Motor problems',
      wm_drainage_issues: 'Drainage issues',
      wm_spinning_problems: 'Spinning problems',
      wm_water_inlet_problems: 'Water inlet problems',
    },
  },
  general_appliance_repair: {
    label: 'General Home Appliance Repair',
    subtypes: {
      microwave_repair: 'Microwave repair',
      oven_repair: 'Oven repair',
      other_appliance: 'Other supported household appliances',
    },
  },
};

export const CATEGORY_SLUGS = Object.keys(CATEGORIES);
export const isCategory = (x) => typeof x === 'string' && Object.hasOwn(CATEGORIES, x);
export const categoryLabel = (x) => CATEGORIES[x]?.label || x || 'Repair';
export const isSubtype = (category, subtype) =>
  isCategory(category) &&
  typeof subtype === 'string' &&
  Object.hasOwn(CATEGORIES[category].subtypes, subtype);

// Category names used before the fixed list existed -> new slug. Anything unknown falls back to general_appliance_repair
// (the original value is preserved in `legacyCategory`).
export const LEGACY_CATEGORY_MAP = {
  Electrical: 'electrical_work',
  'Fan Repair': 'electrical_work',
  'AC Service': 'ac_repair',
  Plumbing: 'plumbing',
  Refrigerator: 'refrigerator_repair',
  'Washing Machine': 'washing_machine_repair',
  'Appliance Repair': 'general_appliance_repair',
};
export const legacyToSlug = (name) =>
  isCategory(name) ? name : LEGACY_CATEGORY_MAP[name] || 'general_appliance_repair';
