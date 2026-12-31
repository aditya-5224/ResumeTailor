const { normalizeResume, normalizeSettings, SECTION_TITLES } = require('./resume.schema');
const { PATHS } = require('./resume.icons');

// Header font taken from the reference resume (Times New Roman), used by every template.
const HEADER_FONT = '"Times New Roman", "Liberation Serif", Times, serif';

/**
 * ATS-safe resume renderer.
 *
 * Design rules (based on current ATS parsing guidance):
 *  - strictly single column, no tables / text boxes / images / icons
 *  - standard section headings (Summary, Education, Skills, Experience, Projects, Certifications)
 *  - web-safe fonts only (Times New Roman / Calibri / Arial, with metric-compatible fallbacks)
 *  - real <ul><li> bullets, selectable text, real hyperlinks
 *  - contact details in the page body (never in a header/footer)
 */

const MM_TO_PX = 96 / 25.4;
const PAGE_H_PX = 297 * MM_TO_PX;
const PAGE_W_MM = 210;

const THEMES = {
  classic: {
    label: 'Classic',
    font: '"Times New Roman", "Liberation Serif", Times, serif',
    base: 10,
    name: 23,
    heading: 11,
    lineHeight: 1.18,
    margin: { top: 12, bottom: 12, side: 15 }, // mm
    accent: '#000000',
    headingStyle: 'rule',
    centerHeader: true,
  },
  modern: {
    label: 'Modern',
    font: 'Calibri, Carlito, "Segoe UI", Arial, "Liberation Sans", sans-serif',
    base: 10,
    name: 24,
    heading: 11,
    lineHeight: 1.2,
    margin: { top: 12, bottom: 12, side: 15 },
    accent: '#1f3a5f',
    headingStyle: 'rule',
    centerHeader: true,
  },
  compact: {
    label: 'Compact',
    font: 'Arial, "Liberation Sans", Helvetica, sans-serif',
    base: 9.5,
    name: 21,
    heading: 10.5,
    lineHeight: 1.18,
    margin: { top: 10, bottom: 10, side: 13 },
    accent: '#000000',
    headingStyle: 'rule',
    centerHeader: true,
  },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^mailto:/i.test(value)) return value;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return '';
}

function displayUrl(raw) {
  return String(raw || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

function dateRange(start, end) {
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}

function bulletList(items) {
  if (!items || !items.length) return '';
  return `<ul>${items.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
}

function row(left, right) {
  if (!left && !right) return '';
  return `<div class="row"><div class="l">${left}</div>${right ? `<div class="r">${esc(right)}</div>` : ''}</div>`;
}

/* ---------- section renderers ---------- */

const renderers = {
  summary: (r) => (r.summary ? `<p class="summary">${esc(r.summary)}</p>` : ''),

  education: (r) =>
    r.education
      .map(
        (e) => `<div class="entry">
          ${row(`<b>${esc(e.institution)}</b>${e.location ? `<span class="muted">, ${esc(e.location)}</span>` : ''}`, dateRange(e.start, e.end))}
          ${e.degree || e.gpa ? `<div class="sub"><i>${esc(e.degree)}</i>${e.gpa ? `${e.degree ? ' | ' : ''}${esc(e.gpa)}` : ''}</div>` : ''}
          ${bulletList(e.details)}
        </div>`
      )
      .join(''),

  skills: (r) =>
    `<div class="skills">${r.skills
      .map((s) => `<div class="skill-line">${s.category ? `<b>${esc(s.category)}:</b> ` : ''}${esc(s.items)}</div>`)
      .join('')}</div>`,

  experience: (r) =>
    r.experience
      .map(
        (e) => `<div class="entry">
          ${row(`<b>${esc(e.organization || e.role)}</b>${e.organization && e.location ? `<span class="muted">, ${esc(e.location)}</span>` : ''}`, dateRange(e.start, e.end))}
          ${e.organization && e.role ? `<div class="sub"><i>${esc(e.role)}</i></div>` : ''}
          ${bulletList(e.bullets)}
        </div>`
      )
      .join(''),

  projects: (r) =>
    r.projects
      .map((p) => {
        const href = safeUrl(p.link);
        const title = `<b>${esc(p.name)}</b>${p.tech ? ` <span class="muted">| ${esc(p.tech)}</span>` : ''}${
          href ? ` <span class="muted">|</span> <a href="${esc(href)}">${esc(displayUrl(p.link))}</a>` : ''
        }`;
        return `<div class="entry">${row(title, p.date)}${bulletList(p.bullets)}</div>`;
      })
      .join(''),

  certifications: (r) =>
    `<ul class="plain">${r.certifications
      .map((c) => `<li>${esc(c.name)}${c.issuer ? ` — ${esc(c.issuer)}` : ''}${c.date ? ` (${esc(c.date)})` : ''}</li>`)
      .join('')}</ul>`,

  achievements: (r) => bulletList(r.achievements),
};

function hasContent(key, r) {
  switch (key) {
    case 'summary': return Boolean(r.summary);
    case 'education': return r.education.length > 0;
    case 'skills': return r.skills.length > 0;
    case 'experience': return r.experience.length > 0;
    case 'projects': return r.projects.length > 0;
    case 'certifications': return r.certifications.length > 0;
    case 'achievements': return r.achievements.length > 0;
    default: return false;
  }
}

const icon = (key) =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="${PATHS[key]}"/></svg>`;

const findLink = (links, key) => links.find((l) => new RegExp(key, 'i').test(`${l.label} ${l.url}`));

function renderHeader(r) {
  const b = r.basics;
  const parts = [];
  if (b.location) parts.push(esc(b.location));
  if (b.phone) parts.push(esc(b.phone));
  if (b.email) parts.push(`<a href="mailto:${esc(b.email)}">${esc(b.email)}</a>`);

  // LinkedIn + GitHub always appear: a real link when the user gave a URL, plain placeholder text when not.
  const linkedin = findLink(b.links, 'linkedin');
  const github = findLink(b.links, 'github');
  [['linkedin', 'LinkedIn', linkedin], ['github', 'GitHub', github]].forEach(([key, label, link]) => {
    const href = link ? safeUrl(link.url) : '';
    parts.push(
      href
        ? `<a class="social" href="${esc(href)}">${icon(key)}<span>${label}</span></a>`
        : `<span class="social placeholder">${icon(key)}<span>${label}</span></span>`
    );
  });

  b.links
    .filter((l) => l !== linkedin && l !== github)
    .forEach((l) => {
      const href = safeUrl(l.url);
      const text = esc(l.label || displayUrl(l.url));
      parts.push(href ? `<a href="${esc(href)}">${text}</a>` : text);
    });

  return `<header>
    <h1>${esc(b.name) || 'Your Name'}</h1>
    ${b.headline ? `<div class="headline">${esc(b.headline)}</div>` : ''}
    <div class="contact">${parts.join('<span class="sep"> | </span>')}</div>
  </header>`;
}

/* ---------- styles ---------- */

function buildCss(theme, mode) {
  const m = theme.margin;
  const accent = theme.accent;
  const paper =
    mode === 'preview'
      ? `
    html { background: #e9ecf1; }
    body { margin: 0; padding: 18px 0 40px; }
    #resume {
      width: ${PAGE_W_MM}mm; margin: 0 auto; background: #fff;
      padding: ${m.top}mm ${m.side}mm ${m.bottom}mm;
      box-shadow: 0 2px 14px rgba(15, 23, 42, .18);
      min-height: 297mm;
      background-image: linear-gradient(to bottom, transparent calc(297mm - 2px), rgba(220, 38, 38, .55) calc(297mm - 2px), rgba(220, 38, 38, .55) 297mm);
      background-size: 100% 297mm; background-repeat: repeat-y; background-color: #fff;
    }`
      : `
    html, body { margin: 0; padding: 0; background: #fff; }
    #resume { width: 100%; }`;

  return `
    * { box-sizing: border-box; }
    :root { --scale: 1; }
    ${paper}
    #resume {
      font-family: ${theme.font};
      font-size: calc(${theme.base}pt * var(--scale));
      line-height: ${theme.lineHeight};
      color: #111;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    header { font-family: ${HEADER_FONT}; text-align: ${theme.centerHeader ? 'center' : 'left'}; margin-bottom: calc(5pt * var(--scale)); }
    h1 { margin: 0; font-size: calc(${theme.name}pt * var(--scale)); line-height: 1.1; font-weight: 700; color: ${accent}; letter-spacing: .2px; }
    .headline { font-size: calc(${theme.base + 1}pt * var(--scale)); font-weight: 600; margin-top: 2pt; }
    .contact { margin-top: 3pt; font-size: calc(${theme.base - 0.5}pt * var(--scale)); }
    .contact a { color: inherit; text-decoration: none; }
    .contact a.social { color: #0b4fa8; text-decoration: underline; }
    .social { white-space: nowrap; }
    .social .ico { width: 1.05em; height: 1.05em; vertical-align: -0.2em; margin-right: 0.25em; color: #111; }
    .social.placeholder { color: #111; }
    .contact .sep { color: #666; }
    section { margin-top: calc(6pt * var(--scale)); }
    h2 {
      margin: 0 0 calc(3pt * var(--scale)); padding-bottom: 1.5pt;
      font-size: calc(${theme.heading}pt * var(--scale)); font-weight: 700; letter-spacing: .6px;
      text-transform: uppercase; color: ${accent}; border-bottom: 1px solid ${accent};
      break-after: avoid; page-break-after: avoid;
    }
    .entry { margin-bottom: calc(3pt * var(--scale)); break-inside: avoid; page-break-inside: avoid; }
    .entry:last-child { margin-bottom: 0; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 10pt; }
    .row .l { flex: 1 1 auto; min-width: 0; }
    .row .r { flex: 0 0 auto; white-space: nowrap; font-size: calc(${theme.base - 0.5}pt * var(--scale)); }
    .sub { margin-top: .5pt; }
    .muted { color: #444; font-weight: 400; }
    a { color: #0b4fa8; text-decoration: none; }
    ul { margin: calc(1.5pt * var(--scale)) 0 0; padding-left: 14pt; list-style: disc; }
    ul.plain { margin-top: 0; }
    li { margin: 0 0 calc(1pt * var(--scale)); padding-left: 1pt; orphans: 2; widows: 2; }
    .summary { margin: 0; text-align: left; }
    .skill-line { margin-bottom: calc(1.5pt * var(--scale)); }
    @media print { #resume { box-shadow: none; } }
  `;
}

/**
 * Auto-fit: shrinks type slightly (never below 86%) until the resume fits the requested page count.
 * Runs identically in the live preview iframe and inside headless Chromium for the PDF.
 */
function buildFitScript(theme, maxPages) {
  const usable = PAGE_H_PX - (theme.margin.top + theme.margin.bottom) * MM_TO_PX;
  return `
  (function () {
    var USABLE = ${usable.toFixed(2)};
    var MAX = ${maxPages};
    var root = document.documentElement;
    var el = document.getElementById('resume');
    function h() {
      var kids = el.children;
      if (!kids.length) return 0;
      return kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top;
    }
    var scales = [];
    for (var s = 100; s >= 86; s--) scales.push(s / 100);
    var used = 1;
    for (var i = 0; i < scales.length; i++) {
      used = scales[i];
      root.style.setProperty('--scale', used);
      if (h() <= USABLE * MAX) break;
    }
    var content = h();
    var result = {
      type: 'resume-fit',
      scale: used,
      pages: Math.max(1, Math.ceil((content - 2) / USABLE)),
      maxPages: MAX,
      overflow: content > USABLE * MAX + 2,
      height: Math.ceil(document.documentElement.scrollHeight),
      fillRatio: Math.min(1, content / (USABLE * Math.max(1, Math.ceil((content - 2) / USABLE))))
    };
    window.__resumeFit = result;
    try { window.parent && window.parent !== window && window.parent.postMessage(result, '*'); } catch (e) {}
  })();`;
}

/**
 * @param {object} resumeInput  structured resume (will be normalized)
 * @param {object} settingsInput { template, maxPages, sectionOrder, hiddenSections }
 * @param {object} opts { mode: 'preview' | 'print', level }
 */
function renderResumeHtml(resumeInput, settingsInput = {}, opts = {}) {
  const mode = opts.mode === 'preview' ? 'preview' : 'print';
  const resume = normalizeResume(resumeInput);
  const settings = normalizeSettings(settingsInput, opts.level);
  const theme = THEMES[settings.template] || THEMES.classic;

  const body = settings.sectionOrder
    .filter((key) => !settings.hiddenSections.includes(key) && hasContent(key, resume))
    .map((key) => `<section data-section="${key}"><h2>${esc(SECTION_TITLES[key])}</h2>${renderers[key](resume)}</section>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${esc(resume.basics.name || 'Resume')} - Resume</title>
<style>${buildCss(theme, mode)}</style>
</head>
<body data-mode="${mode}">
<main id="resume">
${renderHeader(resume)}
${body}
</main>
<script>${buildFitScript(theme, settings.maxPages)}</script>
</body>
</html>`;
}

module.exports = {
  renderResumeHtml,
  THEMES,
  PAGE_H_PX,
  MM_TO_PX,
};
