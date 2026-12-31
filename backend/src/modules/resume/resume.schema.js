const { z } = require('zod');

/**
 * The structured resume is the single source of truth.
 * AI output -> normalizeResume() -> editor / preview / PDF / DOCX / ATS score.
 *
 * Every field is optional + defaulted so a half-filled editor never crashes the renderer.
 */

const str = (max = 500) => z.string().max(max).default('');
const bullets = z.array(z.string().max(700)).max(12).default([]);

const linkSchema = z.object({
  label: str(40),
  url: str(300),
});

const basicsSchema = z.object({
  name: str(120),
  headline: str(160),
  email: str(160),
  phone: str(60),
  location: str(120),
  links: z.array(linkSchema).max(6).default([]),
});

const skillGroupSchema = z.object({
  category: str(80),
  items: str(900), // comma separated, easy to edit as one input
});

const experienceSchema = z.object({
  role: str(160),
  organization: str(160),
  location: str(120),
  start: str(30),
  end: str(30),
  bullets,
});

const projectSchema = z.object({
  name: str(160),
  tech: str(300),
  link: str(300),
  date: str(40),
  bullets,
});

const educationSchema = z.object({
  institution: str(200),
  degree: str(200),
  location: str(120),
  start: str(30),
  end: str(30),
  gpa: str(40),
  details: bullets,
});

const certificationSchema = z.object({
  name: str(250),
  issuer: str(160),
  date: str(40),
});

const resumeSchema = z.object({
  basics: basicsSchema.default({}),
  summary: str(1200),
  skills: z.array(skillGroupSchema).max(10).default([]),
  experience: z.array(experienceSchema).max(10).default([]),
  projects: z.array(projectSchema).max(10).default([]),
  education: z.array(educationSchema).max(6).default([]),
  certifications: z.array(certificationSchema).max(12).default([]),
  achievements: z.array(z.string().max(400)).max(10).default([]),
});

const SECTION_KEYS = ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];

const SECTION_TITLES = {
  summary: 'Summary',
  education: 'Education',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  certifications: 'Certifications',
  achievements: 'Achievements',
};

const TEMPLATES = ['classic', 'modern', 'compact'];

const settingsSchema = z.object({
  template: z.enum(TEMPLATES).default('classic'),
  maxPages: z.coerce.number().int().min(1).max(3).default(1),
  sectionOrder: z.array(z.enum(SECTION_KEYS)).default([]),
  hiddenSections: z.array(z.enum(SECTION_KEYS)).default([]),
});

function defaultSectionOrder(level) {
  if (level === 'experienced') {
    return ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements'];
  }
  // Students / freshers: education is the strongest signal, so it goes up.
  return ['summary', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'];
}

function normalizeSettings(input = {}, level = 'fresher') {
  const parsed = settingsSchema.safeParse(input || {});
  const settings = parsed.success ? parsed.data : settingsSchema.parse({});

  // Guarantee every section appears exactly once in the order list.
  const seen = new Set();
  const order = [];
  [...settings.sectionOrder, ...defaultSectionOrder(level)].forEach((key) => {
    if (!seen.has(key)) {
      seen.add(key);
      order.push(key);
    }
  });
  settings.sectionOrder = order;
  return settings;
}

const clean = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/**
 * Parse -> trim -> drop empty entries. Never throws: returns an empty resume if input is garbage.
 */
function normalizeResume(input) {
  const parsed = resumeSchema.safeParse(input && typeof input === 'object' ? input : {});
  const r = parsed.success ? parsed.data : resumeSchema.parse({});

  const cleanBullets = (list) => list.map(clean).filter(Boolean);

  r.basics = {
    ...r.basics,
    name: clean(r.basics.name),
    headline: clean(r.basics.headline),
    email: clean(r.basics.email),
    phone: clean(r.basics.phone),
    location: clean(r.basics.location),
    links: r.basics.links
      .map((l) => ({ label: clean(l.label), url: clean(l.url) }))
      .filter((l) => l.url || l.label),
  };
  r.summary = clean(r.summary);
  r.skills = r.skills
    .map((s) => ({ category: clean(s.category), items: clean(s.items) }))
    .filter((s) => s.items);
  r.experience = r.experience
    .map((e) => ({
      ...e,
      role: clean(e.role),
      organization: clean(e.organization),
      location: clean(e.location),
      start: clean(e.start),
      end: clean(e.end),
      bullets: cleanBullets(e.bullets),
    }))
    .filter((e) => e.role || e.organization);
  r.projects = r.projects
    .map((p) => ({
      ...p,
      name: clean(p.name),
      tech: clean(p.tech),
      link: clean(p.link),
      date: clean(p.date),
      bullets: cleanBullets(p.bullets),
    }))
    .filter((p) => p.name);
  r.education = r.education
    .map((e) => ({
      ...e,
      institution: clean(e.institution),
      degree: clean(e.degree),
      location: clean(e.location),
      start: clean(e.start),
      end: clean(e.end),
      gpa: clean(e.gpa),
      details: cleanBullets(e.details),
    }))
    .filter((e) => e.institution || e.degree);
  r.certifications = r.certifications
    .map((c) => ({ name: clean(c.name), issuer: clean(c.issuer), date: clean(c.date) }))
    .filter((c) => c.name);
  r.achievements = r.achievements.map(clean).filter(Boolean);
  return r;
}

module.exports = {
  resumeSchema,
  settingsSchema,
  normalizeResume,
  normalizeSettings,
  defaultSectionOrder,
  SECTION_KEYS,
  SECTION_TITLES,
  TEMPLATES,
};
