process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'smoke-test-no-api-call';
// Run: node test/smoke.js   (set PUPPETEER_EXECUTABLE_PATH if Chromium isn't auto-detected)
const fs = require('fs');
const path = require('path');
const { generateResumePdf, measureFit, closeBrowser } = require('../src/modules/resume/resume.pdf');
const { generateResumeDocx } = require('../src/modules/resume/resume.docx');
const { scoreResume } = require('../src/modules/ats/ats.service');

(async () => {
  const resume = JSON.parse(fs.readFileSync(path.join(__dirname, 'sample-resume.json'), 'utf8'));
  const jd = fs.readFileSync(path.join(__dirname, 'sample-jd.txt'), 'utf8');
  const out = path.join(__dirname, 'out');
  fs.mkdirSync(out, { recursive: true });

  for (const template of ['classic', 'modern', 'compact']) {
    const { buffer, pages, scale, overflow } = await generateResumePdf(resume, { template, maxPages: 1 }, 'student');
    fs.writeFileSync(path.join(out, `resume_${template}.pdf`), buffer);
    console.log(`PDF ${template}: ${buffer.length} bytes, pages=${pages}, scale=${scale}, overflow=${overflow}`);
  }
  for (const template of ['classic', 'modern']) {
    const fit = await measureFit(resume, { template, maxPages: 1 }, 'student');
    const docx = await generateResumeDocx(resume, { template }, 'student', { scale: fit.scale });
    fs.writeFileSync(path.join(out, `resume_${template}.docx`), docx);
    console.log(`DOCX ${template}: ${docx.length} bytes`);
  }
  const ats = scoreResume(resume, { jobDescription: jd, pageCount: 1, maxPages: 1 });
  console.log(JSON.stringify({ score: ats.score, grade: ats.grade, matched: ats.keywords.matched.length, total: ats.keywords.total, missing: ats.keywords.missing.map(k=>k.term), checks: ats.checks.map(c => `${c.id}:${c.points}/${c.max}`) }, null, 1));
  await closeBrowser();
})().catch((e) => { console.error(e); process.exit(1); });
