import React, { useMemo } from 'react';
import { Bookmark } from 'lucide-react';
import type { GameModeOption, GamePlugin, RuleFieldSchema } from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { loadSavedGamePreset, saveGamePreset } from '../lib/storage';

interface RulesConfiguratorProps {
  plugin: GamePlugin;
  mode: GameModeOption;
  rules: Record<string, unknown>;
  disabled?: boolean;
  onChangeRules: (next: Record<string, unknown>) => void;
  onNotify?: (msg: string) => void;
}

export const RulesConfigurator: React.FC<RulesConfiguratorProps> = ({
  plugin,
  mode,
  rules,
  disabled = false,
  onChangeRules,
  onNotify,
}) => {
  const { t, loc } = useI18n();
  const savedPreset = useMemo(() => loadSavedGamePreset(plugin.meta.id), [plugin.meta.id, rules]);

  const visibleFields = plugin.rulesSchema.filter((f) => {
    if (f.teamsOnly && mode.teamCount === 0) return false;
    if (f.visibleWhen) {
      const depVal = rules[f.visibleWhen.key];
      if (depVal !== f.visibleWhen.value) return false;
    }
    return true;
  });

  // Group fields by category label preserving order
  const groups = useMemo(() => {
    const map = new Map<string, { title: string; fields: RuleFieldSchema[] }>();
    for (const field of visibleFields) {
      const catKey = field.category.en;
      if (!map.has(catKey)) {
        map.set(catKey, { title: loc(field.category), fields: [] });
      }
      map.get(catKey)!.fields.push(field);
    }
    return Array.from(map.values());
  }, [visibleFields, loc]);

  const matchesPreset = (values: Record<string, unknown>) =>
    Object.entries(values).every(([k, v]) => rules[k] === v);

  const handleSaveCustomPreset = () => {
    saveGamePreset(plugin.meta.id, rules);
    onNotify?.(`${t.mySavedPreset} ✓`);
  };

  return (
    <div>
      {/* Presets Row */}
      <div className="presets-row">
        {plugin.presets.map((preset) => (
          <button
            key={preset.id}
            id={`preset-${preset.id}`}
            type="button"
            disabled={disabled}
            title={loc(preset.description)}
            className={`preset-chip ${matchesPreset(preset.values) ? 'active' : ''}`}
            onClick={() => onChangeRules({ ...rules, ...preset.values })}
          >
            {loc(preset.label)}
          </button>
        ))}

        {savedPreset && (
          <button
            type="button"
            disabled={disabled}
            className={`preset-chip ${matchesPreset(savedPreset) ? 'active' : ''}`}
            onClick={() => onChangeRules({ ...rules, ...savedPreset })}
          >
            ★ {t.mySavedPreset}
          </button>
        )}

        {!disabled && (
          <button
            type="button"
            className="preset-chip"
            onClick={handleSaveCustomPreset}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Bookmark size={13} />
            <span>{t.saveMyPreset}</span>
          </button>
        )}
      </div>

      {/* Grouped Rule Fields */}
      {groups.map((group) => (
        <div key={group.title} className="rule-group">
          <h4 className="rule-group-title">{group.title}</h4>
          {group.fields.map((field) => {
            const val = rules[field.key] ?? field.defaultValue;

            if (field.type === 'boolean') {
              const checked = Boolean(val);
              return (
                <div key={field.key} className="rule-row">
                  <div>
                    <span className="rule-label">{loc(field.label)}</span>
                    <span className="rule-desc">{loc(field.description)}</span>
                  </div>
                  <button
                    id={`rule-toggle-${field.key}`}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    disabled={disabled}
                    className={`switch ${checked ? 'checked' : ''}`}
                    onClick={() => onChangeRules({ ...rules, [field.key]: !checked })}
                  >
                    <span className="switch-knob" />
                  </button>
                </div>
              );
            }

            if (field.type === 'select' && field.options) {
              return (
                <div key={field.key} className="rule-row">
                  <div style={{ flex: 1 }}>
                    <span className="rule-label">{loc(field.label)}</span>
                    <span className="rule-desc">{loc(field.description)}</span>
                  </div>
                  <select
                    id={`rule-select-${field.key}`}
                    className="select"
                    style={{ width: 'auto', minWidth: 160 }}
                    disabled={disabled}
                    value={String(val)}
                    onChange={(e) => {
                      const matched = field.options!.find((o) => String(o.value) === e.target.value);
                      onChangeRules({
                        ...rules,
                        [field.key]: matched ? matched.value : e.target.value,
                      });
                    }}
                  >
                    {field.options.map((opt) => (
                      <option key={String(opt.value)} value={String(opt.value)}>
                        {loc(opt.label)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }

            if (field.type === 'number') {
              const numVal = typeof val === 'number' ? val : Number(val ?? field.defaultValue);
              return (
                <div key={field.key} className="rule-row">
                  <div style={{ flex: 1 }}>
                    <span className="rule-label">{loc(field.label)}</span>
                    <span className="rule-desc">{loc(field.description)}</span>
                  </div>
                  <input
                    id={`rule-number-${field.key}`}
                    type="number"
                    className="input"
                    style={{ width: 110, textAlign: 'center' }}
                    disabled={disabled}
                    min={field.min}
                    max={field.max}
                    value={Number.isFinite(numVal) ? numVal : ''}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (!Number.isFinite(parsed)) return;
                      onChangeRules({ ...rules, [field.key]: parsed });
                    }}
                    onBlur={(e) => {
                      let parsed = Number(e.target.value);
                      if (!Number.isFinite(parsed)) parsed = Number(field.defaultValue);
                      if (field.min !== undefined) parsed = Math.max(field.min, parsed);
                      if (field.max !== undefined) parsed = Math.min(field.max, parsed);
                      onChangeRules({ ...rules, [field.key]: Math.round(parsed) });
                    }}
                  />
                </div>
              );
            }

            if (field.type === 'text') {
              const textVal = typeof val === 'string' ? val : String(field.defaultValue ?? '');
              return (
                <div key={field.key} className="rule-row">
                  <div style={{ flex: 1 }}>
                    <label htmlFor={`rule-text-${field.key}`} className="rule-label">{loc(field.label)}</label>
                    <span className="rule-desc">{loc(field.description)}</span>
                  </div>
                  <input
                    id={`rule-text-${field.key}`}
                    type="text"
                    className="input"
                    style={{ width: 170 }}
                    maxLength={24}
                    disabled={disabled}
                    value={textVal}
                    onChange={(e) => onChangeRules({ ...rules, [field.key]: e.target.value })}
                  />
                </div>
              );
            }

            return null;
          })}
        </div>
      ))}
    </div>
  );
};
