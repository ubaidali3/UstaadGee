// The six fixed service categories (ids are the slugs stored by the backend; keep in sync with backend/src/config/categories.js).
export const CATEGORIES = [
  {
    id: 'ac_repair',
    name: 'AC Repair & Service',
    icon: 'Snowflake',
    hint: 'Installation, gas charging, cooling problems, maintenance',
    subtypes: [
      ['ac_installation', 'AC installation'],
      ['ac_gas_charging', 'AC gas charging'],
      ['ac_cooling_problems', 'Cooling problems'],
      ['ac_maintenance', 'AC maintenance'],
    ],
  },
  {
    id: 'electrical_work',
    name: 'Electrical Work',
    icon: 'Zap',
    hint: 'Wiring, switches, sockets, fans, lights and faults',
    subtypes: [
      ['electrical_wiring', 'Electrical wiring'],
      ['switches_sockets', 'Switches and sockets'],
      ['fan_repair', 'Fan repair'],
      ['lights_faults', 'Lights and electrical faults'],
    ],
  },
  {
    id: 'plumbing',
    name: 'Plumbing',
    icon: 'Droplets',
    hint: 'Pipes, taps, leaks, drainage and bathroom fittings',
    subtypes: [
      ['water_pipe_repair', 'Water pipe repair'],
      ['tap_faucet_repair', 'Tap and faucet repair'],
      ['water_leakage', 'Water leakage'],
      ['drainage_bathroom', 'Drainage and bathroom fittings'],
    ],
  },
  {
    id: 'refrigerator_repair',
    name: 'Refrigerator & Freezer Repair',
    icon: 'Refrigerator',
    hint: 'Cooling issues, compressor, gas and thermostat',
    subtypes: [
      ['fridge_cooling_issues', 'Refrigerator cooling issues'],
      ['compressor_problems', 'Compressor problems'],
      ['gas_thermostat_issues', 'Gas and thermostat issues'],
    ],
  },
  {
    id: 'washing_machine_repair',
    name: 'Washing Machine Repair',
    icon: 'WashingMachine',
    hint: 'Motor, drainage, spinning and water inlet problems',
    subtypes: [
      ['wm_motor_problems', 'Motor problems'],
      ['wm_drainage_issues', 'Drainage issues'],
      ['wm_spinning_problems', 'Spinning problems'],
      ['wm_water_inlet_problems', 'Water inlet problems'],
    ],
  },
  {
    id: 'general_appliance_repair',
    name: 'General Home Appliance Repair',
    icon: 'Hammer',
    hint: 'Microwaves, ovens and other household appliances',
    subtypes: [
      ['microwave_repair', 'Microwave repair'],
      ['oven_repair', 'Oven repair'],
      ['other_appliance', 'Other supported household appliances'],
    ],
  },
];

// Names used before the fixed list existed (only for display of data not yet migrated).
const LEGACY_NAMES = {
  Electrical: 'electrical_work',
  'Fan Repair': 'electrical_work',
  'AC Service': 'ac_repair',
  Plumbing: 'plumbing',
  Refrigerator: 'refrigerator_repair',
  'Washing Machine': 'washing_machine_repair',
  'Appliance Repair': 'general_appliance_repair',
};

export const categoryOf = (x) => CATEGORIES.find((c) => c.id === x || c.id === LEGACY_NAMES[x]);

export const categoryLabel = (x) => categoryOf(x)?.name || x || 'Repair';

export const subtypeLabel = (cat, id) =>
  categoryOf(cat)?.subtypes.find(([i]) => i === id)?.[1] || '';
