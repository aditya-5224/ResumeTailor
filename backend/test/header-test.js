process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'x';
const fs = require('fs'); const path = require('path');
const { generateResumePdf, measureFit, closeBrowser } = require('../src/modules/resume/resume.pdf');
const { generateResumeDocx } = require('../src/modules/resume/resume.docx');
(async () => {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'sample-resume.json'), 'utf8'));
  const out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
  const variants = { withlinks: base, nolinks: { ...base, basics: { ...base.basics, links: [] } }, onlygithub: { ...base, basics: { ...base.basics, links: [{ label: 'GitHub', url: 'github.com/aditya' }, { label: 'Portfolio', url: 'https://adi.dev' }] } } };
  for (const [name, r] of Object.entries(variants)) {
    for (const template of ['modern', 'classic']) {
      const { buffer } = await generateResumePdf(r, { template }, 'student');
      fs.writeFileSync(path.join(out, `${name}_${template}.pdf`), buffer);
    }
    const fit = await measureFit(r, { template: 'modern' }, 'student');
    fs.writeFileSync(path.join(out, `${name}.docx`), await generateResumeDocx(r, { template: 'modern' }, 'student', { scale: fit.scale }));
  }
  await closeBrowser(); console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
