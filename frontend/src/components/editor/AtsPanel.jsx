import React, { useState } from 'react';

const STATUS_ICON = { pass: '✓', warn: '!', fail: '✕' };

function Gauge({ score, grade, loading }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const color = score >= 80 ? 'var(--success-color, #10b981)' : score >= 60 ? 'var(--warning-color, #f59e0b)' : 'var(--error-color, #ef4444)';
  return (
    <div className={`ats-gauge ${loading ? 'is-loading' : ''}`}>
      <svg viewBox="0 0 130 130" width="150" height="150" role="img" aria-label={`ATS score ${score} out of 100`}>
        <circle cx="65" cy="65" r={radius} fill="none" stroke="var(--border-color-hover, rgba(0,0,0,.1))" strokeWidth="11" />
        <circle
          cx="65" cy="65" r={radius} fill="none" stroke={color} strokeWidth="11" strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - score / 100)}
          transform="rotate(-90 65 65)" style={{ transition: 'stroke-dashoffset .6s ease, stroke .3s' }}
        />
        <text x="65" y="64" textAnchor="middle" className="gauge-score">{score}</text>
        <text x="65" y="84" textAnchor="middle" className="gauge-label">/ 100</text>
      </svg>
      <div className="gauge-grade" style={{ color }}>{grade}</div>
    </div>
  );
}

export function AtsPanel({ ats, loading, gaps = [], changeNotes = [], hasJobDescription }) {
  const [showNotes, setShowNotes] = useState(false);
  if (!ats) return <div className="panel-empty">Calculating your ATS score…</div>;

  return (
    <div className="ats-panel">
      <div className="ats-top">
        <Gauge score={ats.score} grade={ats.grade} loading={loading} />
        <div className="ats-top-text">
          <h3>ATS compatibility</h3>
          <p>
            {ats.hasJobDescription
              ? 'Scored against the job description you pasted, plus parsing and writing-quality checks. Updates live as you edit.'
              : 'No job description was provided, so this score covers structure and writing quality only. Re-tailor with a job description to add keyword matching.'}
          </p>
        </div>
      </div>

      {ats.suggestions?.length > 0 && (
        <div className="ats-card">
          <h4>Biggest improvements available</h4>
          <ul className="suggestions">
            {ats.suggestions.map((s) => (
              <li key={s.id}>
                <span className="gain">+{s.potentialGain}</span>
                <div><strong>{s.label}.</strong> {s.tip}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ats.hasJobDescription && (
        <div className="ats-card">
          <h4>Keywords <small>{ats.keywords.matched.length} of {ats.keywords.total} found</small></h4>
          {ats.keywords.matched.length > 0 && (
            <div className="chips">
              {ats.keywords.matched.map((k) => <span key={k} className="chip chip-ok">✓ {k}</span>)}
            </div>
          )}
          {ats.keywords.missing.length > 0 && (
            <>
              <div className="chips-title">Not found in your resume</div>
              <div className="chips">
                {ats.keywords.missing.map((k) => (
                  <span key={k.term} className={`chip chip-miss ${k.importance >= 3 ? 'is-required' : ''}`} title={k.importance >= 3 ? 'Mentioned as a core requirement' : ''}>
                    {k.term}
                  </span>
                ))}
              </div>
              <p className="honesty-note">
                Only add a keyword if it is genuinely true for you. Claiming skills you do not have tends to surface in
                interviews and background checks.
              </p>
            </>
          )}
        </div>
      )}

      {gaps.length > 0 && (
        <div className="ats-card">
          <h4>Requirements your resume does not evidence</h4>
          <ul className="plain-list">{gaps.map((g) => <li key={g}>{g}</li>)}</ul>
          <p className="honesty-note">These were left out on purpose. If you do have this experience, add it in the Edit tab.</p>
        </div>
      )}

      <div className="ats-card">
        <h4>Score breakdown</h4>
        <ul className="checks">
          {ats.checks.map((c) => (
            <li key={c.id} className={`check check-${c.status}`}>
              <span className="check-icon">{STATUS_ICON[c.status]}</span>
              <div className="check-body">
                <div className="check-head">
                  <strong>{c.label}</strong>
                  <span>{c.points} / {c.max}</span>
                </div>
                <div className="check-bar"><div style={{ width: `${(c.points / c.max) * 100}%` }} /></div>
                <small>{c.detail}</small>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {changeNotes.length > 0 && (
        <div className="ats-card">
          <button type="button" className="link-btn" onClick={() => setShowNotes((v) => !v)}>
            {showNotes ? '▾' : '▸'} What the AI changed
          </button>
          {showNotes && <ul className="plain-list">{changeNotes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </div>
      )}

      <p className="ats-disclaimer">{ats.disclaimer}</p>
    </div>
  );
}
