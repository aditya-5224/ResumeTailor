const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ExternalHyperlink,
  ImageRun,
  AlignmentType,
  TabStopType,
  BorderStyle,
  LevelFormat,
} = require('docx');
const { normalizeResume, normalizeSettings, SECTION_TITLES } = require('./resume.schema');
const { PNG } = require('./resume.icons');

const HEADER_FONT = 'Times New Roman';

const FONTS = { classic: 'Times New Roman', modern: 'Calibri', compact: 'Arial' };
const SIZES = { classic: 20, modern: 20, compact: 19 }; // half-points (10pt / 9.5pt)
const A4 = { width: 11906, height: 16838 };
const MARGIN_TWIPS = { classic: { top: 680, side: 850 }, modern: { top: 680, side: 850 }, compact: { top: 570, side: 740 } };

function safeUrl(raw) {
  const value = String(raw || '').trim();
  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
  return '';
}

function dateRange(start, end) {
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}

async function generateResumeDocx(resumeInput, settingsInput = {}, level, { scale = 1 } = {}) {
  const resume = normalizeResume(resumeInput);
  const settings = normalizeSettings(settingsInput, level);
  const font = FONTS[settings.template] || FONTS.classic;
  const size = Math.max(15, Math.round((SIZES[settings.template] || 21) * Math.min(1, Math.max(0.8, scale * 0.96))));
  const margins = MARGIN_TWIPS[settings.template] || MARGIN_TWIPS.classic;
  const contentWidth = A4.width - margins.side * 2;
  const accent = settings.template === 'modern' ? '1F3A5F' : '000000';
  const centered = true;

  const run = (text, extra = {}) => new TextRun({ text, font, size, ...extra });

  const link = (text, url) =>
    new ExternalHyperlink({
      link: url,
      children: [new TextRun({ text, font, size: size - 1, color: '0B4FA8' })],
    });

  const heading = (title) =>
    new Paragraph({
      heading: 'Heading2',
      spacing: { before: 140, after: 60 },
      keepNext: true,
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 1 } },
      children: [new TextRun({ text: title.toUpperCase(), font, size: size + 2, bold: true, color: accent })],
    });

  const bullet = (text) =>
    new Paragraph({
      numbering: { reference: 'resume-bullets', level: 0 },
      spacing: { after: 20 },
      children: [run(text)],
    });

  const splitRow = (leftChildren, rightText) =>
    new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
      keepNext: true,
      spacing: { before: 40 },
      children: [...leftChildren, ...(rightText ? [run(`\t${rightText}`)] : [])],
    });

  const children = [];

  /* header: centered, Times New Roman (same as the reference resume) */
  const b = resume.basics;
  const hRun = (text, extra = {}) => new TextRun({ text, font: HEADER_FONT, size, ...extra });
  children.push(
    new Paragraph({
      heading: 'Title',
      alignment: AlignmentType.CENTER,
      spacing: { after: 20 },
      children: [new TextRun({ text: b.name || 'Your Name', font: HEADER_FONT, size: size * 2 + 6, bold: true, color: accent })],
    })
  );
  if (b.headline) {
    children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [hRun(b.headline, { bold: true })] }));
  }

  const hLink = (text, url) =>
    new ExternalHyperlink({ link: url, children: [new TextRun({ text, font: HEADER_FONT, size: size - 1, color: '0B4FA8', underline: {} })] });
  const icon = (key) => new ImageRun({ type: 'png', data: Buffer.from(PNG[key], 'base64'), transformation: { width: 11, height: 11 } });
  const findLink = (k) => b.links.find((l) => new RegExp(k, 'i').test(`${l.label} ${l.url}`));
  const linkedin = findLink('linkedin');
  const github = findLink('github');

  const items = [];
  [b.location, b.phone].filter(Boolean).forEach((t) => items.push([hRun(t)]));
  if (b.email) items.push([hLink(b.email, `mailto:${b.email}`)]);
  [['linkedin', 'LinkedIn', linkedin], ['github', 'GitHub', github]].forEach(([key, label, link]) => {
    const href = link ? safeUrl(link.url) : '';
    items.push(href ? [icon(key), hRun(' '), hLink(label, href)] : [icon(key), hRun(` ${label}`)]);
  });
  b.links
    .filter((l) => l !== linkedin && l !== github)
    .forEach((l) => {
      const href = safeUrl(l.url);
      items.push([href ? hLink(l.label || l.url, href) : hRun(l.label || l.url)]);
    });

  const contactRuns = [];
  items.forEach((parts, i) => {
    if (i > 0) contactRuns.push(hRun('  |  '));
    contactRuns.push(...parts);
  });
  children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: contactRuns }));

  /* sections */
  const builders = {
    summary: () => (resume.summary ? [new Paragraph({ children: [run(resume.summary)] })] : []),
    education: () =>
      resume.education.flatMap((e) => [
        splitRow(
          [run(e.institution, { bold: true }), ...(e.location ? [run(`, ${e.location}`)] : [])],
          dateRange(e.start, e.end)
        ),
        ...(e.degree || e.gpa
          ? [new Paragraph({ children: [run(e.degree, { italics: true }), ...(e.gpa ? [run(`${e.degree ? ' | ' : ''}${e.gpa}`)] : [])] })]
          : []),
        ...e.details.map(bullet),
      ]),
    skills: () =>
      resume.skills.map(
        (s) =>
          new Paragraph({
            spacing: { after: 20 },
            children: [...(s.category ? [run(`${s.category}: `, { bold: true })] : []), run(s.items)],
          })
      ),
    experience: () =>
      resume.experience.flatMap((e) => [
        splitRow(
          [run(e.organization || e.role, { bold: true }), ...(e.organization && e.location ? [run(`, ${e.location}`)] : [])],
          dateRange(e.start, e.end)
        ),
        ...(e.organization && e.role ? [new Paragraph({ keepNext: true, children: [run(e.role, { italics: true })] })] : []),
        ...e.bullets.map(bullet),
      ]),
    projects: () =>
      resume.projects.flatMap((p) => {
        const href = safeUrl(p.link);
        const left = [run(p.name, { bold: true })];
        if (p.tech) left.push(run(` | ${p.tech}`));
        if (href) {
          left.push(run(' | '));
          left.push(link(p.link.replace(/^https?:\/\/(www\.)?/i, ''), href));
        }
        return [splitRow(left, p.date), ...p.bullets.map(bullet)];
      }),
    certifications: () =>
      resume.certifications.map((c) =>
        bullet(`${c.name}${c.issuer ? ` — ${c.issuer}` : ''}${c.date ? ` (${c.date})` : ''}`)
      ),
    achievements: () => resume.achievements.map(bullet),
  };

  const has = {
    summary: !!resume.summary,
    education: resume.education.length > 0,
    skills: resume.skills.length > 0,
    experience: resume.experience.length > 0,
    projects: resume.projects.length > 0,
    certifications: resume.certifications.length > 0,
    achievements: resume.achievements.length > 0,
  };

  settings.sectionOrder
    .filter((key) => !settings.hiddenSections.includes(key) && has[key])
    .forEach((key) => {
      children.push(heading(SECTION_TITLES[key]));
      children.push(...builders[key]());
    });

  const doc = new Document({
    creator: b.name || 'Resume',
    title: `${b.name || 'Resume'} - Resume`,
    styles: {
      default: { document: { run: { font, size } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font, bold: true }, paragraph: { spacing: { after: 20 } } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font, bold: true }, paragraph: { outlineLevel: 1 } },
      ],
    },
    numbering: {
      config: [
        {
          reference: 'resume-bullets',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 360, hanging: 220 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: A4.width, height: A4.height },
            margin: { top: margins.top, bottom: margins.top, left: margins.side, right: margins.side },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

module.exports = { generateResumeDocx };
