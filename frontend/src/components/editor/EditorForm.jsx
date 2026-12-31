import React, { useState } from 'react';

const wordCount = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

const EMPTY = {
  experience: () => ({ role: '', organization: '', location: '', start: '', end: '', bullets: [''] }),
  project: () => ({ name: '', tech: '', link: '', date: '', bullets: [''] }),
  education: () => ({ institution: '', degree: '', location: '', start: '', end: '', gpa: '', details: [] }),
  certification: () => ({ name: '', issuer: '', date: '' }),
  skill: () => ({ category: '', items: '' }),
  link: () => ({ label: '', url: '' }),
};

function Field({ label, value, onChange, placeholder, type = 'text', className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      <input type={type} value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange, rows = 3, hint, placeholder }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea rows={rows} value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint}
    </label>
  );
}

function Section({ title, count, defaultOpen = false, children, action }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`form-section-card ${open ? 'open' : ''}`}>
      <header>
        <button type="button" className="section-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="chevron">{open ? '▾' : '▸'}</span>
          <strong>{title}</strong>
          {count !== undefined && <span className="count-pill">{count}</span>}
        </button>
        {open && action}
      </header>
      {open && <div className="section-body">{children}</div>}
    </section>
  );
}

function EntryCard({ title, onUp, onDown, onDelete, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`entry-card ${open ? 'open' : ''}`}>
      <div className="entry-head">
        <button type="button" className="entry-title" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="chevron">{open ? '▾' : '▸'}</span>
          {title || <em>Untitled entry</em>}
        </button>
        <div className="entry-actions">
          {onUp && <button type="button" onClick={onUp} aria-label="Move up">↑</button>}
          {onDown && <button type="button" onClick={onDown} aria-label="Move down">↓</button>}
          <button type="button" className="danger" onClick={onDelete} aria-label="Delete entry">🗑</button>
        </div>
      </div>
      {open && <div className="entry-body">{children}</div>}
    </div>
  );
}

function BulletsEditor({ label = 'Bullet points', bullets, onChange, placeholder }) {
  const set = (i, value) => onChange(bullets.map((b, idx) => (idx === i ? value : b)));
  const remove = (i) => onChange(bullets.filter((_, idx) => idx !== i));
  const move = (i, d) => {
    const next = [...bullets];
    const t = i + d;
    if (t < 0 || t >= next.length) return;
    [next[i], next[t]] = [next[t], next[i]];
    onChange(next);
  };
  return (
    <div className="bullets-editor">
      <span className="bullets-label">{label}</span>
      {bullets.map((bullet, i) => {
        const words = wordCount(bullet);
        const tone = words > 32 ? 'bad' : words > 28 ? 'warn' : '';
        return (
          <div className="bullet-row" key={i}>
            <span className="bullet-dot">•</span>
            <div className="bullet-input">
              <textarea
                rows={2}
                value={bullet}
                placeholder={placeholder || 'Start with an action verb: Built, Reduced, Led… include a number if you have one'}
                onChange={(e) => set(i, e.target.value)}
              />
              <small className={`word-count ${tone}`}>
                {words} words{tone === 'bad' ? ' — too long, aim for 12–28' : tone === 'warn' ? ' — getting long' : ''}
              </small>
            </div>
            <div className="bullet-actions">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move bullet up">↑</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === bullets.length - 1} aria-label="Move bullet down">↓</button>
              <button type="button" className="danger" onClick={() => remove(i)} aria-label="Delete bullet">×</button>
            </div>
          </div>
        );
      })}
      <button type="button" className="add-btn small" onClick={() => onChange([...bullets, ''])}>+ Add bullet</button>
    </div>
  );
}

function ListEditor({ items, onChange, makeEmpty, addLabel, renderTitle, renderBody, defaultOpenFirst = false }) {
  const move = (i, d) => {
    const next = [...items];
    const t = i + d;
    if (t < 0 || t >= next.length) return;
    [next[i], next[t]] = [next[t], next[i]];
    onChange(next);
  };
  const patch = (i, partial) => onChange(items.map((item, idx) => (idx === i ? { ...item, ...partial } : item)));
  return (
    <>
      {items.map((item, i) => (
        <EntryCard
          key={i}
          defaultOpen={defaultOpenFirst && i === 0}
          title={renderTitle(item)}
          onUp={i > 0 ? () => move(i, -1) : null}
          onDown={i < items.length - 1 ? () => move(i, 1) : null}
          onDelete={() => onChange(items.filter((_, idx) => idx !== i))}
        >
          {renderBody(item, (partial) => patch(i, partial))}
        </EntryCard>
      ))}
      <button type="button" className="add-btn" onClick={() => onChange([...items, makeEmpty()])}>+ {addLabel}</button>
    </>
  );
}

export function EditorForm({ resume, onChange }) {
  const set = (partial) => onChange({ ...resume, ...partial });
  const setBasics = (partial) => set({ basics: { ...resume.basics, ...partial } });
  const summaryWords = wordCount(resume.summary || '');

  const links = resume.basics.links;
  const isKind = (l, kind) => new RegExp(kind, 'i').test(`${l.label} ${l.url}`);
  const linkedinLink = links.find((l) => isKind(l, 'linkedin'));
  const githubLink = links.find((l) => isKind(l, 'github'));
  const otherLinks = links.map((link, index) => ({ link, index })).filter(({ link }) => link !== linkedinLink && link !== githubLink);
  const patchLink = (index, partial) => setBasics({ links: links.map((l, i) => (i === index ? { ...l, ...partial } : l)) });
  // Writes the dedicated LinkedIn / GitHub field back into the links list (creating or updating its entry).
  const setSocial = (kind, label, url) => {
    const existing = kind === 'linkedin' ? linkedinLink : githubLink;
    if (existing) setBasics({ links: links.map((l) => (l === existing ? { ...l, label, url } : l)) });
    else setBasics({ links: [...links, { label, url }] });
  };

  return (
    <div className="editor-form">
      <p className="form-intro">
        Read through everything below. Each section expands so you can fix wording, add details the AI missed, or remove
        anything you don&apos;t want. The preview on the right updates as you type.
      </p>

      <Section title="Contact details" defaultOpen>
        <div className="grid-2">
          <Field label="Full name" value={resume.basics.name} onChange={(v) => setBasics({ name: v })} />
          <Field label="Target role / headline" value={resume.basics.headline} onChange={(v) => setBasics({ headline: v })} placeholder="Software Engineer Intern" />
          <Field label="Email" type="email" value={resume.basics.email} onChange={(v) => setBasics({ email: v })} />
          <Field label="Phone" value={resume.basics.phone} onChange={(v) => setBasics({ phone: v })} />
          <Field label="Location" value={resume.basics.location} onChange={(v) => setBasics({ location: v })} placeholder="City, State/Country" className="span-2" />
        </div>
        <div className="grid-2">
          <Field label="LinkedIn URL" value={linkedinLink?.url} onChange={(v) => setSocial('linkedin', 'LinkedIn', v)} placeholder="https://linkedin.com/in/your-name" />
          <Field label="GitHub URL" value={githubLink?.url} onChange={(v) => setSocial('github', 'GitHub', v)} placeholder="https://github.com/your-name" />
        </div>
        <small className="word-count">Leave a URL empty and the resume shows a plain “LinkedIn” / “GitHub” label instead of a link.</small>
        <span className="bullets-label" style={{ display: 'block', marginTop: 10 }}>Other links (portfolio, LeetCode…)</span>
        {otherLinks.map(({ link, index }) => (
          <div className="grid-link" key={index}>
            <Field label="Label" value={link.label} onChange={(v) => patchLink(index, { label: v })} />
            <Field label="URL" value={link.url} onChange={(v) => patchLink(index, { url: v })} placeholder="https://" />
            <button type="button" className="danger icon-btn" onClick={() => setBasics({ links: resume.basics.links.filter((_, idx) => idx !== index) })} aria-label="Remove link">×</button>
          </div>
        ))}
        <button type="button" className="add-btn small" onClick={() => setBasics({ links: [...resume.basics.links, EMPTY.link()] })}>+ Add link</button>
      </Section>

      <Section title="Summary" defaultOpen>
        <Area
          label="Professional summary"
          rows={4}
          value={resume.summary}
          onChange={(v) => set({ summary: v })}
          hint={<small className={`word-count ${summaryWords > 75 ? 'bad' : ''}`}>{summaryWords} words — ideal is 30–65</small>}
        />
      </Section>

      <Section title="Education" count={resume.education.length}>
        <ListEditor
          items={resume.education}
          onChange={(education) => set({ education })}
          makeEmpty={EMPTY.education}
          addLabel="Add education"
          renderTitle={(e) => [e.institution, e.degree].filter(Boolean).join(' — ')}
          renderBody={(e, patch) => (
            <>
              <div className="grid-2">
                <Field label="Institution" value={e.institution} onChange={(v) => patch({ institution: v })} className="span-2" />
                <Field label="Degree" value={e.degree} onChange={(v) => patch({ degree: v })} className="span-2" />
                <Field label="Location" value={e.location} onChange={(v) => patch({ location: v })} />
                <Field label="CGPA / Percentage" value={e.gpa} onChange={(v) => patch({ gpa: v })} placeholder="CGPA: 8.9" />
                <Field label="Start" value={e.start} onChange={(v) => patch({ start: v })} placeholder="Sep 2025" />
                <Field label="End" value={e.end} onChange={(v) => patch({ end: v })} placeholder="Present" />
              </div>
              <BulletsEditor label="Extra details (optional: coursework, honours)" bullets={e.details} onChange={(details) => patch({ details })} />
            </>
          )}
        />
      </Section>

      <Section title="Skills" count={resume.skills.length}>
        <ListEditor
          items={resume.skills}
          onChange={(skills) => set({ skills })}
          makeEmpty={EMPTY.skill}
          addLabel="Add skill group"
          renderTitle={(s) => s.category || s.items.slice(0, 40)}
          renderBody={(s, patch) => (
            <>
              <Field label="Category" value={s.category} onChange={(v) => patch({ category: v })} placeholder="Programming Languages" />
              <Area label="Skills (comma separated)" rows={2} value={s.items} onChange={(v) => patch({ items: v })} />
            </>
          )}
        />
      </Section>

      <Section title="Experience" count={resume.experience.length}>
        <ListEditor
          items={resume.experience}
          onChange={(experience) => set({ experience })}
          makeEmpty={EMPTY.experience}
          addLabel="Add experience"
          renderTitle={(e) => [e.organization, e.role].filter(Boolean).join(' — ')}
          renderBody={(e, patch) => (
            <>
              <div className="grid-2">
                <Field label="Organization / Program" value={e.organization} onChange={(v) => patch({ organization: v })} />
                <Field label="Role" value={e.role} onChange={(v) => patch({ role: v })} />
                <Field label="Location" value={e.location} onChange={(v) => patch({ location: v })} className="span-2" />
                <Field label="Start" value={e.start} onChange={(v) => patch({ start: v })} placeholder="Jan 2025" />
                <Field label="End" value={e.end} onChange={(v) => patch({ end: v })} placeholder="Present" />
              </div>
              <BulletsEditor bullets={e.bullets} onChange={(bullets) => patch({ bullets })} />
            </>
          )}
        />
      </Section>

      <Section title="Projects" count={resume.projects.length}>
        <ListEditor
          items={resume.projects}
          onChange={(projects) => set({ projects })}
          makeEmpty={EMPTY.project}
          addLabel="Add project"
          renderTitle={(p) => p.name}
          renderBody={(p, patch) => (
            <>
              <div className="grid-2">
                <Field label="Project name" value={p.name} onChange={(v) => patch({ name: v })} className="span-2" />
                <Field label="Technologies" value={p.tech} onChange={(v) => patch({ tech: v })} placeholder="React, Node.js, MongoDB" className="span-2" />
                <Field label="Link (optional)" value={p.link} onChange={(v) => patch({ link: v })} placeholder="https://github.com/…" />
                <Field label="Date" value={p.date} onChange={(v) => patch({ date: v })} placeholder="2025" />
              </div>
              <BulletsEditor bullets={p.bullets} onChange={(bullets) => patch({ bullets })} />
            </>
          )}
        />
      </Section>

      <Section title="Certifications" count={resume.certifications.length}>
        <ListEditor
          items={resume.certifications}
          onChange={(certifications) => set({ certifications })}
          makeEmpty={EMPTY.certification}
          addLabel="Add certification"
          renderTitle={(c) => c.name}
          renderBody={(c, patch) => (
            <div className="grid-2">
              <Field label="Name" value={c.name} onChange={(v) => patch({ name: v })} className="span-2" />
              <Field label="Issuer" value={c.issuer} onChange={(v) => patch({ issuer: v })} />
              <Field label="Date" value={c.date} onChange={(v) => patch({ date: v })} placeholder="2025" />
            </div>
          )}
        />
      </Section>

      <Section title="Achievements" count={resume.achievements.length}>
        <BulletsEditor
          label="Achievements & awards"
          bullets={resume.achievements}
          onChange={(achievements) => set({ achievements })}
          placeholder="e.g. Ranked top 4% of 47,951 participants in GSSoC '26"
        />
      </Section>
    </div>
  );
}
