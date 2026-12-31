/**
 * Keyword helpers for ATS scoring.
 * Matching is alias-aware (JS = JavaScript, REST = RESTful APIs, K8s = Kubernetes ...)
 * so a resume is not penalised for using a different spelling of the same thing.
 */

const ALIAS_GROUPS = [
  ['javascript', 'js', 'ecmascript', 'es6'],
  ['typescript', 'ts'],
  ['node.js', 'nodejs', 'node js', 'node'],
  ['react', 'react.js', 'reactjs'],
  ['next.js', 'nextjs', 'next js'],
  ['vue', 'vue.js', 'vuejs'],
  ['angular', 'angularjs'],
  ['express', 'express.js', 'expressjs'],
  ['rest api', 'rest apis', 'restful api', 'restful apis', 'rest', 'restful', 'restful services', 'rest services'],
  ['graphql', 'graph ql'],
  ['postgresql', 'postgres', 'psql'],
  ['mongodb', 'mongo', 'mongo db'],
  ['mysql', 'my sql'],
  ['sql', 'structured query language'],
  ['nosql', 'no sql', 'no-sql'],
  ['kubernetes', 'k8s'],
  ['docker', 'containerization', 'containers'],
  ['ci/cd', 'cicd', 'ci cd', 'continuous integration', 'continuous delivery', 'continuous deployment'],
  ['aws', 'amazon web services'],
  ['gcp', 'google cloud', 'google cloud platform'],
  ['azure', 'microsoft azure'],
  ['machine learning', 'ml'],
  ['artificial intelligence', 'ai'],
  ['natural language processing', 'nlp'],
  ['large language models', 'llm', 'llms'],
  ['generative ai', 'gen ai', 'genai'],
  ['data structures', 'dsa', 'data structures and algorithms', 'data structures & algorithms', 'algorithms'],
  ['object-oriented programming', 'oop', 'oops', 'object oriented programming', 'object oriented'],
  ['system design', 'systems design', 'low level design', 'high level design', 'lld', 'hld'],
  ['microservices', 'micro services', 'microservice'],
  ['multi-threading', 'multithreading', 'multi threading', 'concurrency', 'concurrent programming'],
  ['version control', 'git', 'github', 'gitlab'],
  ['c++', 'cpp', 'c plus plus'],
  ['c#', 'csharp', 'c sharp'],
  ['.net', 'dotnet', 'asp.net'],
  ['golang', 'go'],
  ['agile', 'scrum', 'agile methodologies'],
  ['unit testing', 'unit tests', 'junit', 'jest', 'pytest', 'test automation', 'automated testing'],
  ['problem solving', 'problem-solving', 'analytical skills', 'analytical thinking'],
  ['communication', 'communication skills', 'verbal and written communication'],
  ['teamwork', 'team player', 'collaboration', 'collaborative', 'cross-functional'],
  ['rag', 'retrieval augmented generation', 'retrieval-augmented generation'],
  ['spring boot', 'springboot', 'spring'],
  ['apache kafka', 'kafka'],
  ['tailwind css', 'tailwind', 'tailwindcss'],
  ['html', 'html5'],
  ['css', 'css3'],
];

const aliasLookup = new Map();
ALIAS_GROUPS.forEach((group, idx) => group.forEach((term) => aliasLookup.set(term, idx)));

const STOPWORDS = new Set(
  ('a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your ' +
    'work working experience years year role job team teams strong ability able skills skill required requirements preferred responsibilities qualification qualifications including include must plus etc using use used new good great looking candidate position company join across within').split(' ')
);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function normalizeText(text) {
  return ` ${String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')} `;
}

function termRegex(term) {
  const t = escapeRegex(term.toLowerCase().trim()).replace(/\\ /g, '[ \\-]');
  // custom boundaries so c++, c#, .net, node.js behave
  return new RegExp(`(?<![a-z0-9+#])${t}(?:s|es)?(?![a-z0-9+#])`, 'i');
}

function variantsOf(keyword) {
  const k = keyword.toLowerCase().trim();
  const idx = aliasLookup.get(k);
  if (idx === undefined) return [k];
  return ALIAS_GROUPS[idx];
}

// A resume that names a specific technology implicitly covers the umbrella term.
const IMPLIES = {
  nosql: ['mongodb', 'redis', 'dynamodb', 'cassandra', 'couchdb', 'firebase', 'firestore'],
  'relational databases': ['mysql', 'postgresql', 'sql server', 'oracle', 'sqlite'],
  sql: ['mysql', 'postgresql', 'sql server', 'sqlite'],
  'cloud computing': ['aws', 'azure', 'gcp', 'google cloud'],
  cloud: ['aws', 'azure', 'gcp', 'google cloud'],
  'version control': ['git', 'github', 'gitlab'],
  'unit testing': ['junit', 'jest', 'pytest', 'mocha', 'unit tests', 'test suite'],
  'object-oriented programming': ['java', 'c++', 'c#'],
  teamwork: ['collaborated', 'collaboration', 'team of', '-member team'],
  communication: ['presented', 'workshops', 'outreach', 'mentored'],
  agile: ['scrum', 'sprint', 'kanban'],
  microservices: ['microservice'],
};

/** Does `normalizedText` contain keyword (or any alias of it)? */
function containsKeyword(normalizedText, keyword) {
  const k = keyword.toLowerCase().trim();
  const idx = aliasLookup.get(k);
  // Short ambiguous aliases (go, node, spring, rest, ts, js, ai, ml) only count when they ARE the keyword itself.
  const ambiguous = new Set(['go', 'node', 'spring', 'rest', 'ts', 'js', 'ai', 'ml', 'git', 'es6', 'algorithms', 'containers']);
  const candidates = variantsOf(k).filter((v) => v === k || !ambiguous.has(v));
  const direct = idx === undefined ? termRegex(k).test(normalizedText) : candidates.some((v) => termRegex(v).test(normalizedText));
  if (direct) return true;
  const implied = IMPLIES[k];
  return Boolean(implied) && implied.some((v) => termRegex(v).test(normalizedText));
}

/** Curated tech/skill dictionary used when the AI did not return JD keywords. */
const TECH_TERMS = [
  'java', 'python', 'javascript', 'typescript', 'c++', 'c#', 'golang', 'rust', 'scala', 'kotlin', 'swift', 'ruby', 'php', 'sql', 'bash',
  'react', 'next.js', 'angular', 'vue', 'node.js', 'express', 'django', 'flask', 'fastapi', 'spring boot', '.net', 'graphql', 'rest api',
  'html', 'css', 'tailwind css', 'redux', 'webpack',
  'postgresql', 'mysql', 'mongodb', 'redis', 'elasticsearch', 'kafka', 'rabbitmq', 'dynamodb', 'cassandra', 'nosql',
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'jenkins', 'ci/cd', 'linux', 'git', 'github actions',
  'microservices', 'system design', 'data structures', 'object-oriented programming', 'design patterns', 'multi-threading',
  'distributed systems', 'api design', 'unit testing', 'agile', 'oauth', 'jwt', 'websockets', 'grpc',
  'machine learning', 'deep learning', 'natural language processing', 'large language models', 'generative ai', 'rag', 'pytorch', 'tensorflow',
  'scikit-learn', 'pandas', 'numpy', 'data analysis', 'data visualization', 'tableau', 'power bi', 'etl', 'spark', 'hadoop', 'airflow',
  'selenium', 'cypress', 'jira', 'figma', 'excel', 'networking', 'operating systems', 'dbms',
  'problem solving', 'communication', 'teamwork', 'leadership',
];

/**
 * Local (no-LLM) keyword extraction from a job description.
 * Used as a fallback and to supplement AI-provided keywords.
 */
function extractKeywordsFromText(jobDescription = '', limit = 30) {
  const text = normalizeText(jobDescription);
  if (text.trim().length < 20) return [];

  const found = [];
  const seen = new Set();
  const add = (term, importance, type) => {
    const key = term.toLowerCase();
    const groupId = aliasLookup.get(key);
    const dedupeKey = groupId !== undefined ? `g${groupId}` : key;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    found.push({ term, importance, type });
  };

  TECH_TERMS.forEach((term) => {
    if (containsKeyword(text, term)) {
      const count = (text.match(termRegex(term)) || []).length;
      add(term, count >= 3 ? 3 : count === 2 ? 2 : 1, ['problem solving', 'communication', 'teamwork', 'leadership', 'agile'].includes(term) ? 'soft' : 'hard');
    }
  });

  // frequent non-stopword tokens (>=2 mentions) as lower-weight domain terms
  const freq = new Map();
  (text.match(/[a-z][a-z0-9+#.-]{2,}/g) || []).forEach((tok) => {
    const t = tok.replace(/[.-]+$/, '');
    if (t.length < 4 || STOPWORDS.has(t)) return;
    freq.set(t, (freq.get(t) || 0) + 1);
  });
  [...freq.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .forEach(([t]) => add(t, 1, 'domain'));

  return found.slice(0, limit);
}

module.exports = {
  normalizeText,
  containsKeyword,
  extractKeywordsFromText,
  termRegex,
};
