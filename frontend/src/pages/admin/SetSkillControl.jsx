import React, { useState } from 'react';
import { useApp } from '../../ctx.jsx';
import { CATEGORIES, api, categoryLabel, errorText } from '../../lib.js';
import { Button } from '../../ui.jsx';

/* Admin: set a technician's skill directly. */
export function SetSkillControl({ tech, onDone }) {
  const { toast, confirm } = useApp();
  const [v, setV] = useState('');
  async function apply() {
    if (!v) return;
    if (
      !(await confirm({
        title: `Set ${tech.name}'s skill to ${categoryLabel(v)}?`,
        message: 'Their selected subtypes are reset if the category changes.',
        confirmLabel: 'Set skill',
      }))
    )
      return;
    try {
      await api.patch(`/admin/technicians/${tech._id}/skill`, { primarySkill: v });
      toast.success('Skill updated.');
      setV('');
      onDone?.();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  return (
    <div className="set-skill">
      <select
        aria-label={`Set skill for ${tech.name}`}
        value={v}
        onChange={(e) => setV(e.target.value)}
      >
        <option value="">Set skill…</option>
        {CATEGORIES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <Button variant="secondary" className="btn-sm" disabled={!v} onClick={apply}>
        Apply
      </Button>
    </div>
  );
}
