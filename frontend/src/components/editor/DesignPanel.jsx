import React from 'react';

const TEMPLATES = [
  { id: 'classic', name: 'Classic', font: 'Times New Roman', desc: 'Traditional serif, centered header. Safest for conservative firms, consulting and finance.' },
  { id: 'modern', name: 'Modern', font: 'Calibri', desc: 'Clean sans-serif with a subtle navy accent. Great default for tech and product roles.' },
  { id: 'compact', name: 'Compact', font: 'Arial', desc: 'Tighter spacing and 9.5pt type to fit more on one page without shrinking.' },
];

const SECTION_LABELS = {
  summary: 'Summary',
  education: 'Education',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  certifications: 'Certifications',
  achievements: 'Achievements',
};

export function DesignPanel({ settings, onChange }) {
  const move = (index, delta) => {
    const order = [...settings.sectionOrder];
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    onChange({ sectionOrder: order });
  };
  const toggle = (key) => {
    const hidden = settings.hiddenSections.includes(key)
      ? settings.hiddenSections.filter((k) => k !== key)
      : [...settings.hiddenSections, key];
    onChange({ hiddenSections: hidden });
  };

  return (
    <div className="design-panel">
      <div className="ats-card">
        <h4>Template</h4>
        <p className="muted-text">All templates are single-column, use standard section headings and web-safe fonts, and export as selectable-text PDFs, the combination applicant tracking systems parse most reliably.</p>
        <div className="template-grid">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`template-card ${settings.template === t.id ? 'selected' : ''}`}
              onClick={() => onChange({ template: t.id })}
            >
              <strong>{t.name}</strong>
              <span className="template-font">{t.font}</span>
              <small>{t.desc}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="ats-card">
        <h4>Page limit</h4>
        <div className="segmented">
          {[1, 2].map((n) => (
            <button key={n} type="button" className={settings.maxPages === n ? 'active' : ''} onClick={() => onChange({ maxPages: n })}>
              {n} page{n > 1 ? 's' : ''}
            </button>
          ))}
        </div>
        <p className="muted-text">
          One page is the norm for students and under ~8 years of experience. Type size is reduced slightly (never below
          86%) to fit; if it still overflows, trim the weakest bullets.
        </p>
      </div>

      <div className="ats-card">
        <h4>Section order &amp; visibility</h4>
        <ul className="order-list">
          {settings.sectionOrder.map((key, index) => {
            const hidden = settings.hiddenSections.includes(key);
            return (
              <li key={key} className={hidden ? 'is-hidden' : ''}>
                <span>{SECTION_LABELS[key]}</span>
                <div>
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${SECTION_LABELS[key]} up`}>↑</button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === settings.sectionOrder.length - 1} aria-label={`Move ${SECTION_LABELS[key]} down`}>↓</button>
                  <button type="button" onClick={() => toggle(key)}>{hidden ? 'Show' : 'Hide'}</button>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="muted-text">Students and freshers: keep Education near the top. Experienced candidates: lead with Experience.</p>
      </div>
    </div>
  );
}
