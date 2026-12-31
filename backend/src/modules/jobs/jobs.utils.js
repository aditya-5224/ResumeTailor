function stripHtml(input = '') {
  return input.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Supports the new structured resume (fields.resume) and the legacy HTML fields.
function structuredSkillsText(fields = {}) {
  const groups = fields.resume?.skills;
  if (!Array.isArray(groups)) return '';
  return groups.map((g) => g.items || '').join(', ');
}

function extractSkills(fields = {}) {
  const skillsText = structuredSkillsText(fields) || stripHtml(fields.SKILLS || '');
  if (!skillsText) return [];

  const rawSkills = skillsText
    .split(/,|\||\n|:/)
    .map((skill) => skill.trim())
    .filter((skill) => skill.length > 1);

  return [...new Set(rawSkills)].slice(0, 12);
}

function inferRole(fields = {}, resumeText = '') {
  const objective = stripHtml(fields.resume?.summary || fields.OBJECTIVE || '');
  const designation = stripHtml(fields.resume?.basics?.headline || fields.DESIGNATION || '');
  const fallback = stripHtml(resumeText).slice(0, 200);

  const roleHints = [designation, objective, fallback].join(' ');
  const patterns = [
    /software engineer/i,
    /frontend developer/i,
    /react developer/i,
    /backend developer/i,
    /node(?:\.js)? developer/i,
    /full ?stack developer/i,
    /data analyst/i,
    /data scientist/i,
  ];

  for (const pattern of patterns) {
    const match = roleHints.match(pattern);
    if (match) return match[0];
  }

  return designation || 'Software Engineer';
}

function inferExperienceLevel(resumeText = '', fields = {}) {
  const text = `${resumeText} ${fields.resume?.summary || fields.OBJECTIVE || ''}`.toLowerCase();

  if (text.includes('intern') || text.includes('fresher') || text.includes('student')) {
    return 'Intern/Fresher';
  }

  const yearsMatch = text.match(/(\d+)\+?\s+years?/);
  if (yearsMatch) {
    const years = Number(yearsMatch[1]);
    if (years <= 1) return 'Entry Level';
    if (years <= 3) return 'Junior';
    if (years <= 6) return 'Mid Level';
    return 'Senior';
  }

  return 'Entry Level';
}

function buildSearchQueries({ role, skills, experienceLevel }) {
  const primarySkill = skills[0] || 'JavaScript';
  const region = 'India';

  const baseQueries = [
    `${role} ${experienceLevel} jobs ${region}`,
    `${primarySkill} ${role} hiring ${region}`,
    `${role} ${experienceLevel} openings ${region}`,
  ];

  const siteFilters = ['internshala.com', 'indeed.com', 'naukri.com'];
  const allQueries = [];

  for (const query of baseQueries) {
    allQueries.push(query);
    for (const site of siteFilters) {
      allQueries.push(`${query} site:${site}`);
    }
  }

  return [...new Set(allQueries)].slice(0, 9);
}

function normalizeJobResult(item) {
  const title = item.title || item.jobTitle || item.position || item.positionName || '';
  const snippet = item.snippet || item.description || item.summary || item.text || '';
  const url = item.url || item.link || item.jobUrl || item.applyUrl || item.externalApplyLink || item.sourceUrl || '';
  const source = item.source || 'apify';

  const companyMatch = String(title).match(/[-|]\s*([^-|]+)$/);
  const locationText = `${item.location || ''} ${snippet}`;
  const locationMatch = locationText.match(/\b(India|Bengaluru|Bangalore|Pune|Hyderabad|Chennai|Mumbai|Delhi|Noida|Gurgaon|Remote)\b/i);

  return {
    title: String(title).trim(),
    company: String(item.company || item.companyName || item.employerName || item.employer || (companyMatch ? companyMatch[1].trim() : 'Unknown Company')).trim(),
    location: String(item.location || item.city || item.region || (locationMatch ? locationMatch[0] : 'Remote')).trim(),
    url: String(url).trim(),
    source: String(source).trim(),
    snippet: String(snippet).trim(),
  };
}

function deduplicateByUrl(jobs) {
  const map = new Map();
  for (const job of jobs) {
    if (job.url && !map.has(job.url)) {
      map.set(job.url, job);
    }
  }
  return Array.from(map.values());
}

function safeParseJson(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch (err) {
      return null;
    }
  }
}

module.exports = {
  extractSkills,
  inferRole,
  inferExperienceLevel,
  buildSearchQueries,
  normalizeJobResult,
  deduplicateByUrl,
  safeParseJson,
};
