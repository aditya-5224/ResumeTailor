const { normalizeResume } = require('../resume/resume.schema');
const { normalizeText, containsKeyword, extractKeywordsFromText } = require('./ats.keywords');

/**
 * ATS scoring.
 *
 * IMPORTANT: this is an *estimate*. Real ATS products (Workday, Taleo, Greenhouse, Lever, iCIMS...)
 * each parse and rank differently and none publish their formula. The score here measures the things
 * all of them have in common: can the resume be parsed cleanly, does it contain the keywords the job
 * asks for, and are the bullets written the way recruiters/ranking models reward.
 *
 * Weights (with a job description):
 *   Keyword match 40 | Structure & contact 15 | Impact & action verbs 20 | Length & readability 15 | Hygiene 10
 * Without a job description the first bucket is dropped and the rest is rescaled to 100.
 */

const ACTION_VERBS = new Set(
  ('achieved accelerated administered analyzed analysed architected automated built championed collaborated completed configured conducted consolidated contributed coordinated created cut debugged decreased delivered deployed designed developed directed documented drove earned eliminated enabled engineered enforced enhanced established evaluated executed expanded extended fixed formulated founded generated guided identified implemented improved increased initiated integrated introduced launched led maintained managed mentored merged migrated modernized monitored negotiated onboarded optimized orchestrated organized owned partnered performed pioneered planned presented prioritized produced programmed proposed prototyped published reduced refactored released remediated replaced researched resolved restructured reviewed revamped scaled secured shipped simplified solved spearheaded standardized streamlined strengthened supported tested trained transformed troubleshot upgraded validated wrote ranked solved represented organized promoted competed secured earned attained applied exceeded surpassed').split(' ')
);

const FILLER = [
  /\bresponsible for\b/i,
  /\bduties included\b/i,
  /\bhard[- ]?working\b/i,
  /\bteam player\b/i,
  /\bself[- ]?motivated\b/i,
  /\bdetail[- ]?oriented\b/i,
  /\bresults[- ]?driven\b/i,
  /\bpassionate about\b/i,
  /\bquick learner\b/i,
  /\bworked on\b/i,
  /\bhelped with\b/i,
];

const PLACEHOLDER = /(lorem ipsum|your name|example\.com|xxx+|\[.*?\]|todo|tbd|n\/a)/i;

const wordCount = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function allBullets(r) {
  return [
    ...r.experience.flatMap((e) => e.bullets),
    ...r.projects.flatMap((p) => p.bullets),
    ...r.education.flatMap((e) => e.details),
    ...r.achievements,
  ].filter(Boolean);
}

function resumeToPlainText(r) {
  const parts = [
    r.basics.name,
    r.basics.headline,
    r.summary,
    ...r.skills.map((s) => `${s.category} ${s.items}`),
    ...r.experience.flatMap((e) => [e.role, e.organization, ...e.bullets]),
    ...r.projects.flatMap((p) => [p.name, p.tech, ...p.bullets]),
    ...r.education.flatMap((e) => [e.institution, e.degree, ...e.details]),
    ...r.certifications.map((c) => `${c.name} ${c.issuer}`),
    ...r.achievements,
  ];
  return parts.filter(Boolean).join('\n');
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const statusOf = (points, max) => (points >= max * 0.85 ? 'pass' : points >= max * 0.5 ? 'warn' : 'fail');

function check(id, label, points, max, detail, tip) {
  const rounded = Math.round(points * 10) / 10;
  return { id, label, points: rounded, max, status: statusOf(rounded, max), detail, tip: statusOf(rounded, max) === 'pass' ? '' : tip || '' };
}

/**
 * @param {object} resumeInput  structured resume
 * @param {object} options { jobDescription, keywords: [{term, importance, type}], pageCount, maxPages }
 */
function scoreResume(resumeInput, options = {}) {
  const r = normalizeResume(resumeInput);
  const plain = resumeToPlainText(r);
  const normalized = normalizeText(plain);
  const bullets = allBullets(r);
  const hasJd = Boolean((options.jobDescription && options.jobDescription.trim().length > 30) || (options.keywords && options.keywords.length));

  /* ---------- 1. keyword match ---------- */
  let keywordKeywords = [];
  if (Array.isArray(options.keywords) && options.keywords.length) {
    keywordKeywords = options.keywords
      .map((k) => (typeof k === 'string' ? { term: k, importance: 2, type: 'hard' } : k))
      .filter((k) => k && typeof k.term === 'string' && k.term.trim())
      .map((k) => ({ term: k.term.trim(), importance: clamp(Number(k.importance) || 2, 1, 3), type: k.type || 'hard' }));
  } else if (hasJd) {
    keywordKeywords = extractKeywordsFromText(options.jobDescription);
  }
  // de-dupe by lowercase
  const seenTerms = new Set();
  keywordKeywords = keywordKeywords.filter((k) => {
    const key = k.term.toLowerCase();
    if (seenTerms.has(key)) return false;
    seenTerms.add(key);
    return true;
  });

  const matched = [];
  const missing = [];
  let earned = 0;
  let possible = 0;
  keywordKeywords.forEach((k) => {
    const weight = k.importance * (k.type === 'soft' ? 0.6 : 1);
    possible += weight;
    if (containsKeyword(normalized, k.term)) {
      earned += weight;
      matched.push(k);
    } else {
      missing.push(k);
    }
  });
  const keywordRatio = possible > 0 ? earned / possible : 0;
  // Reaching ~85% of weighted keywords is treated as "full marks" — 100% is neither realistic nor desirable.
  const keywordPoints = hasJd && possible > 0 ? clamp(keywordRatio / 0.85, 0, 1) * 40 : 0;

  // keyword stuffing guard
  const words = Math.max(1, wordCount(plain));
  const topFreq = Math.max(
    0,
    ...matched.map((k) => (normalized.match(new RegExp(k.term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length)
  );
  const stuffed = topFreq > 9 && topFreq / words > 0.03;

  /* ---------- 2. structure & contact (15) ---------- */
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.basics.email);
  const phoneOk = r.basics.phone.replace(/\D/g, '').length >= 8;
  let structure = 0;
  structure += r.basics.name ? 2 : 0;
  structure += emailOk ? 2.5 : 0;
  structure += phoneOk ? 2 : 0;
  structure += r.summary ? 1.5 : 0;
  structure += r.skills.length ? 2.5 : 0;
  structure += r.education.length ? 2 : 0;
  structure += r.experience.length || r.projects.length ? 2.5 : 0;

  const structureMissing = [];
  if (!emailOk) structureMissing.push('a valid email');
  if (!phoneOk) structureMissing.push('a phone number');
  if (!r.summary) structureMissing.push('a summary');
  if (!r.skills.length) structureMissing.push('a skills section');
  if (!r.education.length) structureMissing.push('education');
  if (!r.experience.length && !r.projects.length) structureMissing.push('experience or projects');

  /* ---------- 3. impact & action verbs (20) ---------- */
  const withMetric = bullets.filter((b) => /\d/.test(b) || /%/.test(b)).length;
  const metricRatio = bullets.length ? withMetric / bullets.length : 0;
  const startsWithVerb = bullets.filter((b) => ACTION_VERBS.has(b.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, ''))).length;
  const verbRatio = bullets.length ? startsWithVerb / bullets.length : 0;
  const metricPoints = clamp(metricRatio / 0.4, 0, 1) * 10; // 40% of bullets quantified = full marks
  const verbPoints = clamp(verbRatio / 0.85, 0, 1) * 10;

  /* ---------- 4. length & readability (15) ---------- */
  const pageCount = Number(options.pageCount) || 0;
  const maxPages = Number(options.maxPages) || 1;
  let pagePoints = 5;
  let pageDetail = 'Page count not measured yet.';
  if (pageCount) {
    if (pageCount <= maxPages) {
      pagePoints = 5;
      pageDetail = `Fits in ${pageCount} page${pageCount > 1 ? 's' : ''} (limit ${maxPages}).`;
    } else {
      pagePoints = pageCount === maxPages + 1 ? 2 : 0;
      pageDetail = `Runs to ${pageCount} pages; target is ${maxPages}.`;
    }
  }
  const longBullets = bullets.filter((b) => wordCount(b) > 32).length;
  const shortBullets = bullets.filter((b) => wordCount(b) < 6).length;
  const goodLen = bullets.length ? 1 - (longBullets + shortBullets) / bullets.length : 0;
  const lengthPoints = clamp(goodLen / 0.9, 0, 1) * 5;
  const summaryWords = wordCount(r.summary);
  const summaryOk = !r.summary ? 0 : summaryWords >= 25 && summaryWords <= 75 ? 5 : summaryWords <= 100 ? 3 : 1.5;

  /* ---------- 5. hygiene (10) ---------- */
  const fillerHits = FILLER.filter((re) => re.test(plain)).length;
  const firstPerson = /\b(I|my|me)\b/.test([r.summary, ...bullets].join(' '));
  const placeholderHit = PLACEHOLDER.test(plain);
  const hasProfessionalLink = r.basics.links.some((l) => /linkedin|github|portfolio|gitlab|leetcode|kaggle/i.test(`${l.label} ${l.url}`));
  const dateRe = /^(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s)?\d{4}$|^present$|^current$|^\d{1,2}\/\d{4}$/i;
  const datedEntries = [...r.experience, ...r.education].filter((e) => e.start || e.end);
  const badDates = datedEntries.filter((e) => [e.start, e.end].filter(Boolean).some((d) => !dateRe.test(d.trim()))).length;

  let hygiene = 10;
  hygiene -= Math.min(3, fillerHits * 1);
  hygiene -= firstPerson ? 1.5 : 0;
  hygiene -= placeholderHit ? 3 : 0;
  hygiene -= hasProfessionalLink ? 0 : 1.5;
  hygiene -= Math.min(2, badDates);
  hygiene -= stuffed ? 2 : 0;
  hygiene = clamp(hygiene, 0, 10);

  /* ---------- assemble ---------- */
  const checks = [];
  if (hasJd) {
    checks.push(
      check(
        'keywords',
        'Job-description keyword match',
        keywordPoints,
        40,
        possible > 0
          ? `${matched.length} of ${keywordKeywords.length} job keywords found (${Math.round(keywordRatio * 100)}% weighted).`
          : 'No keywords could be extracted from the job description.',
        missing.length ? `Add only what is true for you: ${missing.slice(0, 6).map((k) => k.term).join(', ')}.` : ''
      )
    );
  }
  checks.push(
    check('structure', 'Sections & contact details', structure, 15,
      structureMissing.length ? `Missing: ${structureMissing.join(', ')}.` : 'All standard sections and contact details are present.',
      `Add ${structureMissing.join(', ')}.`)
  );
  checks.push(
    check('metrics', 'Quantified impact', metricPoints, 10,
      `${withMetric} of ${bullets.length} bullets contain a number or percentage (${Math.round(metricRatio * 100)}%).`,
      'Add real numbers where you have them: users, latency, % improvement, problems solved, team size.')
  );
  checks.push(
    check('verbs', 'Action-verb bullets', verbPoints, 10,
      `${startsWithVerb} of ${bullets.length} bullets start with a strong action verb (${Math.round(verbRatio * 100)}%).`,
      'Start each bullet with a verb like Built, Designed, Reduced, Led, Implemented.')
  );
  checks.push(
    check('pages', 'Page length', pagePoints, 5, pageDetail, 'Trim the least relevant bullets or use the Compact template.')
  );
  checks.push(
    check('bulletlen', 'Bullet length', lengthPoints, 5,
      `${longBullets} bullet(s) over 32 words, ${shortBullets} under 6 words.`,
      'Keep bullets to 1–2 lines (about 12–28 words).')
  );
  checks.push(
    check('summary', 'Summary quality', summaryOk, 5,
      r.summary ? `Summary is ${summaryWords} words.` : 'No summary found.',
      'Aim for 2–3 sentences (roughly 30–65 words) naming your target role and strongest proof points.')
  );
  checks.push(
    check('hygiene', 'Wording & hygiene', hygiene, 10,
      [
        fillerHits ? `${fillerHits} filler phrase(s)` : null,
        firstPerson ? 'first-person pronouns' : null,
        placeholderHit ? 'placeholder text' : null,
        hasProfessionalLink ? null : 'no LinkedIn/GitHub/portfolio link',
        badDates ? `${badDates} non-standard date(s)` : null,
        stuffed ? 'possible keyword stuffing' : null,
      ].filter(Boolean).join('; ') || 'No filler, placeholders or date problems found.',
      'Remove filler like "responsible for", avoid I/my, add a professional link, use dates like "Jan 2025 – Present".')
  );

  const totalMax = checks.reduce((s, c) => s + c.max, 0);
  const totalPoints = checks.reduce((s, c) => s + c.points, 0);
  // Capped below 100 on purpose: no tool can promise a perfect ATS result, so the UI should not imply one.
  const score = Math.min(98, Math.round((totalPoints / totalMax) * 100));

  const grade = score >= 90 ? 'Excellent' : score >= 80 ? 'Strong' : score >= 70 ? 'Good' : score >= 55 ? 'Needs work' : 'Weak';

  const suggestions = checks
    .filter((c) => c.status !== 'pass' && c.tip)
    .sort((a, b) => (b.max - b.points) - (a.max - a.points))
    .slice(0, 5)
    .map((c) => ({ id: c.id, label: c.label, tip: c.tip, potentialGain: Math.round(((c.max - c.points) / totalMax) * 100) }));

  return {
    score,
    grade,
    hasJobDescription: hasJd,
    checks,
    keywords: {
      matched: matched.map((k) => k.term),
      missing: missing.map((k) => ({ term: k.term, importance: k.importance, type: k.type })),
      total: keywordKeywords.length,
    },
    suggestions,
    disclaimer:
      'This is an estimate based on parsing, keyword coverage and writing quality. Real ATS tools rank differently, so treat it as a guide, not a guarantee.',
  };
}

module.exports = { scoreResume, resumeToPlainText };
