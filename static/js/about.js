// ===================== About tab: intro, Career, Resources =====================
// Loads after index.html's inline script (escapeHtml, xsectionHtml,
// setExpandableOpen, openExpandableAndFocus, tryOpenHashExpandable,
// PREFERS_REDUCED_MOTION are all defined there and used here).

function internalLink(id, label) {
  return `<button type="button" class="about-link-internal" data-target="${id}">${escapeHtml(label)}</button>`;
}
function toolLink(id, label) {
  return `<button type="button" class="about-link-internal about-link-tool" data-tool-target="${id}">${escapeHtml(label)}</button>`;
}
function externalLink(url, label) {
  return `<a class="ext-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}<span class="ext-indicator" aria-hidden="true">&#8599;</span></a>`;
}

// ---------- Intro copy (exact text; only the named places/projects are wrapped as links) ----------
const ABOUT_INTRO_HTML = `
  <p>Hello, I'm Saber.</p>
  <p>I was born in ${internalLink('roots', 'Tunisia')}, grew up between Italy and France, and studied in ${internalLink('eduLyon', 'Lyon')}, ${internalLink('uToronto', 'Toronto')}, ${internalLink('cbs', 'Copenhagen')} and ${internalLink('taiwan', 'Taiwan')}. Most of what I know came from moving between people, places and slightly overambitious digital projects.</p>
  <p>For more than six years at ${internalLink('unhcr', 'UNHCR')}, I worked across information management, data, CRM, knowledge management, business intelligence and AI. The point was never technology for its own sake. It was helping colleagues find, understand and use information more easily.</p>
  <p>Outside the job title box, I mentor learners through ${internalLink('redi', 'ReDI School')}. I am also the kind of technology enthusiast who tests software and hardware for fun, gets overly invested in open source projects, and will happily spend an evening adjusting a sound system.</p>
  <p>I travel whenever I can. I spent the first three months of this year in Taiwan, studying Mandarin and looking for wild hot springs. I also continue to collect bruises at ${internalLink('bjj', 'BJJ tournaments')} with varying levels of dignity.</p>
  <p>Music is another side of the story. I work with ${externalLink('https://on.soundcloud.com/TkCxhBABopUuaZk90C', 'Comperi')} through ${externalLink('https://youtube.com/@internationalmattermusic?si=GASdqYt905y2pNkl', 'International Matters')}. Comperi is genuinely super talented. I quite literally borrow his ears and skills, and together we bring music from all over the world to you. Have a listen. There is probably something in there that your algorithm forgot to recommend.</p>
  <p>${internalLink('vibeCoding', 'This dashboard')} is a personal experiment built with public UN sources, ${toolLink('claude-code', 'Claude Code')}, ${toolLink('openai-codex', 'Codex')} and ${toolLink('kimi-k26', 'Kimi K2.6')}. It is not an official UN product. It is my way of making serious data easier to explore, adding a little hot sauce, and sharing some of the people and projects that inspired the build.</p>
  <p>If you want the longer version, open a chapter below or download my CV. If you want the even longer version, message me. I have been reliably informed that I enjoy talking, cough cough, yapping, about technology.</p>
`;

// ---------- Career, Side Quests and Places That Taught Me Things ----------
const CAREER_ENTRIES = [
  { id: 'roots', date: 'The beginning', title: 'Tunisia, Italy and France', org: 'Roots',
    desc: "Born in Tunisia and raised between Italy and France. Several cultures, several languages, and probably the reason I rarely believe one perspective tells the whole story.", links: [] },
  { id: 'eduLyon', date: '2013 to 2017', title: 'Bachelor of Business Administration', org: 'IAE Lyon School of Management, Universite Jean Moulin Lyon 3',
    desc: "Studied business, management and international work before discovering that most organizational problems eventually become spreadsheet problems.",
    links: [{ label: 'Visit IAE Lyon', url: 'https://iae.univ-lyon3.fr/' }] },
  { id: 'uToronto', date: 'During the bachelor programme', title: 'Exchange year', org: 'University of Toronto',
    desc: "An exchange year in Toronto that added Canada to the map and strengthened an interest in international environments, languages and how organizations work across cultures.",
    links: [{ label: 'Visit the University of Toronto', url: 'https://www.utoronto.ca/' }] },
  { id: 'china', date: '2017', title: 'International Sales Consultant', org: 'Yohi Brothers',
    desc: "Worked in China on international sales and business development, learning quickly that curiosity and listening travel better than a perfect slide deck.", links: [] },
  { id: 'cbs', date: '2017 to 2019', title: 'Master of Science', org: 'Copenhagen Business School',
    desc: "Studied strategy, organization and digital business in Copenhagen, which eventually became home.",
    links: [{ label: 'Visit Copenhagen Business School', url: 'https://www.cbs.dk/' }] },
  { id: 'gavdi', date: '2018', title: 'Assistant Consultant', org: 'GAVDI',
    desc: "Worked with digital systems and consulting, one of the early stops on the road toward data, CRM and organizational technology.", links: [] },
  { id: 'cbsDigitalAnalyst', date: '2018 to 2019', title: 'Digital Analyst', org: 'Copenhagen Business School',
    desc: "Worked on digital analysis while completing the master programme. A useful lesson in studying transformation while also being asked to help deliver it.", links: [] },
  { id: 'chromologics', date: '2019', title: 'Business Developer', org: 'Chromologics',
    desc: "Supported business development in a science driven startup, translating technical ideas into language that customers and partners could actually use.",
    links: [{ label: 'Visit Chromologics', url: 'https://chromologics.com/' }] },
  { id: 'taiwan', date: '2019 and recent return', title: 'Mandarin learner and guest lecturer', org: 'Tunghai University',
    desc: "Studied Mandarin in Taiwan and later returned as a guest speaker, introducing AI concepts to nontechnical audiences of approximately 30 to 60 people. I also returned for the first three months of this year to continue studying Mandarin and search for wild hot springs.",
    links: [{ label: 'Visit Tunghai University', url: 'https://eng.thu.edu.tw/' }] },
  { id: 'unhcr', date: '2020 to 2026', title: 'Information Management Officer', org: 'UNHCR',
    desc: "Worked across data, CRM, knowledge management, Power BI and responsible AI adoption. Supported Salesforce related work across more than 30 offices and delivered more than 200 sessions in English, French and Italian.",
    links: [{ label: 'Visit UNHCR', url: 'https://www.unhcr.org/' }] },
  { id: 'redi', date: '2020 to present', title: 'Career Coach and Mentor', org: 'ReDI School of Digital Integration',
    desc: "Mentored more than 15 women with refugee backgrounds as they built confidence, technology skills and paths into the labour market. The mentees did the hard work. I mainly asked questions and occasionally fixed a CV margin.",
    links: [{ label: 'Explore ReDI career support', url: 'https://www.redi-school.org/our-career-support' }] },
  { id: 'masterZ', date: '2022', title: 'Diploma in Blockchain and Digital Assets', org: 'Master Z',
    desc: "Explored blockchain and digital assets, including the useful parts, the complicated parts and the parts that required far too many diagrams.", links: [] },
  { id: 'innovationFellowship', date: '2023 to 2024', title: 'UNHCR Innovation Fellow', org: 'UNHCR Innovation Fellowship',
    desc: "Selected as one of approximately 100 fellows globally for an action oriented programme focused on practical innovation, experimentation and people centred problem solving.",
    links: [{ label: 'Explore the Innovation Fellowship', url: 'https://www.unhcr.org/innovation/unhcr-innovation-fellowship' }] },
  { id: 'boxing', date: 'Through 2023', title: 'Boxing and Fitness Coach', org: 'UN City Gym, Copenhagen',
    desc: "Coached boxing and fitness sessions for colleagues. It turns out explaining footwork and explaining a dashboard require surprisingly similar levels of patience.", links: [] },
  { id: 'bjj', date: 'Ongoing side quest', title: 'Competitor, learner and collector of very specific bruises', org: 'Brazilian Jiu Jitsu and MMA',
    desc: "Trained across France, Canada, Taiwan and Denmark, with the occasional BJJ tournament to keep confidence at a healthy level.", links: [] },
  { id: 'intlMatters', date: 'Ongoing side project', title: 'Music from around the world', org: 'International Matters with Comperi',
    desc: "Music is one of the places I go when dashboards have used enough of my brain for the day. I work on International Matters with Comperi, who is genuinely super talented. I quite literally borrow his ears and skills. Together we dig through sounds, ideas and music from around the world, then bring our favourites to you. Have a listen and let your ears travel a little.",
    music: true,
    links: [
      { label: 'Listen to International Matters', url: 'https://youtube.com/@internationalmattermusic?si=GASdqYt905y2pNkl' },
      { label: 'Discover Comperi on SoundCloud', url: 'https://on.soundcloud.com/TkCxhBABopUuaZk90C' },
    ] },
  { id: 'vibeCoding', date: 'Current experiment', title: 'Saber UN MCP', org: 'Personal open source project',
    desc: "A personal prototype using public UN material. Vibe coded with Claude Code, refined with Codex, and connected to Kimi K2.6 for focused chat and data retrieval.",
    links: [
      { label: 'Open the temporary live website', url: 'https://outside-ochre.vercel.app/' },
      { label: 'View the GitHub repository', url: 'https://github.com/saibod/MCP-UN' },
    ] },
];

function renderCareerList() {
  const el = document.getElementById('careerList');
  el.innerHTML = CAREER_ENTRIES.map(entry => {
    const head = `
      <span class="career-head-grid">
        <span class="career-date">${escapeHtml(entry.date)}</span>
        <span class="career-title">${escapeHtml(entry.title)}</span>
        <span class="career-org">${escapeHtml(entry.org)}</span>
      </span>`;
    const linksHtml = entry.links.length
      ? `<div class="career-links">${entry.links.map(l => externalLink(l.url, l.label)).join('')}</div>`
      : '';
    const waveform = entry.music
      ? `<div class="waveform" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<span style="height:${6 + ((i * 37) % 16)}px"></span>`).join('')}</div>`
      : '';
    const body = `<p>${escapeHtml(entry.desc)}</p>${waveform}${linksHtml}`;
    return xsectionHtml(entry.id, head, body);
  }).join('');
}

// ---------- CV download ----------
const CV_PATH = '/static/cv/saber-mejaat-cv.pdf';
// TODO(saber): add the actual CV file at static/cv/saber-mejaat-cv.pdf (or
// update CV_PATH here) - the button below checks for it and only enables
// itself once that file is actually present, so it never links to nothing.
async function initCvButton() {
  const btn = document.getElementById('cvDownloadBtn');
  if (!btn) return;
  try {
    const r = await fetch(CV_PATH, { method: 'HEAD' });
    if (r.ok) {
      btn.href = CV_PATH;
      btn.removeAttribute('aria-disabled');
      btn.setAttribute('download', '');
      btn.textContent = 'Download CV';
    } else {
      throw new Error('CV not found');
    }
  } catch (e) {
    btn.removeAttribute('href');
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = 'CV coming soon';
    btn.title = 'No public CV file is published yet.';
    console.warn('About: CV file not found at', CV_PATH, '- see the TODO in static/js/about.js');
  }
}

// ---------- Open Repositories, Borrowed Brains and Other Rabbit Holes ----------
const RESOURCE_CATEGORIES = [
  ['all', 'All'],
  ['un-data', 'UN and humanitarian data'],
  ['reproducible', 'Reproducible analysis'],
  ['humanitarian-ai', 'Humanitarian AI'],
  ['build-tools', 'Build tools'],
  ['creative', 'Creative Side Projects'],
];

const RESOURCE_ENTRIES = [
  // Core organizations
  { id: 'unhcr-github', name: 'UNHCR GitHub', creator: 'UNHCR', category: 'un-data', url: 'https://github.com/unhcr',
    desc: 'Official public UNHCR repositories, including humanitarian tools, data visualization experiments and reusable code.' },
  { id: 'unhcr-dataviz', name: 'UNHCR Dataviz', creator: 'UNHCR', category: 'un-data', url: 'https://github.com/unhcr-dataviz',
    desc: 'Themes, templates and visualization tools for presenting UNHCR data consistently.' },
  { id: 'unhcr-hf', name: 'UNHCR on Hugging Face', creator: 'UNHCR', category: 'un-data', url: 'https://huggingface.co/unhcr',
    desc: 'A place to explore public models, datasets and experiments connected to the UNHCR community.' },
  { id: 'unops-github', name: 'UNOPS GitHub', creator: 'UNOPS', category: 'un-data', url: 'https://github.com/UNOPS',
    desc: 'Public UNOPS repositories, including digital services and climate related technical projects.' },
  { id: 'legoupil-github', name: 'Edouard Legoupil on GitHub', creator: 'Edouard Legoupil', category: 'un-data', url: 'https://github.com/Edouard-Legoupil',
    desc: 'A large collection of reproducible humanitarian data, visualization and AI experiments built from years of UN data work.' },
  { id: 'legoupil-hf', name: 'Edouard Legoupil on Hugging Face', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://huggingface.co/edouardlgp',
    desc: 'Humanitarian AI experiments covering job classification, survey analysis, retrieval and proposal drafting.' },
  { id: 'legoupil-site', name: "Edouard's project site", creator: 'Edouard Legoupil', category: 'un-data', url: 'https://edouard-legoupil.github.io/',
    desc: 'A practical index of humanitarian data science projects, tutorials and experiments.' },
  // Data exploration
  { id: 'unhcrviz', name: 'Data Literacy and Data Storytelling', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/unhcrviz/',
    desc: 'Turns UNHCR statistics into clearer, reusable charts and data stories.' },
  { id: 'progres-analysis', name: 'Registration Database Analysis', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://github.com/Edouard-Legoupil/proGres-analysis',
    desc: 'Analysis patterns for understanding registration data while keeping reproducibility in view.' },
  { id: 'riddle', name: 'Riddle', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/riddle/',
    desc: 'Tools for parsing and exploring structured data repositories.' },
  { id: 'activityinfo-quality', name: 'Activity Response Monitoring Data Quality', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/ActivtityInfoQuality/',
    desc: 'Checks the quality of response monitoring data before small issues become very large spreadsheets.' },
  // Survey projects
  { id: 'kobocruncher', name: 'Kobocruncher', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/kobocruncher/',
    desc: 'Turns XLSForm survey structures into organized and reproducible analysis reports.' },
  { id: 'high-frequency-checks', name: 'High Frequency Checks', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/HighFrequencyChecks/',
    desc: 'Finds survey quality issues while data collection is still happening.' },
  { id: 'xlsform-util', name: 'XLSForm Utility', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://unhcr-americas.github.io/XlsFormUtil',
    desc: 'Reviews questionnaire encoding before the form reaches the field.' },
  { id: 'survey-designer', name: 'Survey Designer', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://unhcr-americas.github.io/surveyDesigner',
    desc: 'Generates contextualized XLSForm questionnaires from a shared master reference.' },
  // Composite indicators
  { id: 'a2sit', name: 'Admin Level Two Severity Index', creator: 'UNHCR Guatemala', category: 'reproducible', url: 'https://unhcr-guatemala.github.io/A2SIT/',
    desc: 'A reproducible approach to building geographic severity indicators.' },
  { id: 'vuln-score', name: 'Vulnerability Score Calibration', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://unhcr-americas.github.io/VulnerabilityScoreCalibration/',
    desc: 'Tools for testing and calibrating household vulnerability scores.' },
  // Community development
  { id: 'unhcrverse', name: 'UNHCRverse', creator: 'UNHCR', category: 'reproducible', url: 'https://unhcrverse.github.io/unhcrverse/index.html',
    desc: 'An ecosystem of reusable packages and tools for UNHCR related data work.' },
  { id: 'humanitarian-user-group', name: 'Humanitarian User Group', creator: 'Community', category: 'reproducible', url: 'https://humanitarian-user-group.github.io/',
    desc: 'Tutorials and community resources for using R in humanitarian contexts.' },
  { id: 'graveler', name: 'Graveler', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/graveler/',
    desc: 'A starter structure for building humanitarian dashboards quickly and consistently.' },
  { id: 'reproducibility', name: 'Reproducibility for Humanitarian Analysis', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://github.com/unhcr-americas/reproducibility',
    desc: 'A practical introduction to making humanitarian analysis easier to repeat, review and trust.' },
  // Agentic AI
  { id: 'proposal-drafter', name: 'Proposal Drafter', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/proposal_drafter',
    desc: 'An experiment using agents to support project proposal drafting.' },
  { id: 'causal-layer', name: 'Causal Layer Analysis', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/CausalLayerAnalysis',
    desc: 'Explores how agents can support structured analysis of underlying causes and assumptions.' },
  { id: 'excom76', name: 'Meeting Summarisation', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/excom76',
    desc: 'An experiment in turning long meetings into structured, useful summaries.' },
  { id: 'ai-app-template', name: 'AI Application Template', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/ai_app_template',
    desc: 'A starter repository for testing AI application ideas without rebuilding every button from zero.' },
  // Language models and data interpretation
  { id: 'unhcr-reports-explorer', name: 'UNHCR Reports Explorer', creator: 'Matheus Hardt', category: 'humanitarian-ai', url: 'https://matheus-hardt.github.io/unhcrreports',
    desc: 'Explores forced displacement statistics with support from language models.' },
  { id: 'iati-analysis', name: 'IATI Analysis', creator: 'Edouard Legoupil', category: 'un-data', url: 'https://edouard-legoupil.github.io/iati/',
    desc: 'Makes aid transparency data easier to explore and explain.' },
  { id: 'fts-analysis', name: 'OCHA Financial Tracking Analysis', creator: 'Edouard Legoupil', category: 'un-data', url: 'https://edouard-legoupil.github.io/ftsAnalysis/',
    desc: 'Tools for exploring humanitarian funding data from the OCHA Financial Tracking Service.' },
  // Hugging Face Spaces
  { id: 'hf-job-classification', name: 'Job Classification', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://huggingface.co/spaces/edouardlgp/Job_Classification',
    desc: 'Extracts job classifications and skills from a PDF.' },
  { id: 'hf-proposal-fr', name: 'Proposal Drafter in French', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://huggingface.co/spaces/edouardlgp/proposal_drafter_fr',
    desc: 'A French language experiment for drafting humanitarian financial proposals.' },
  { id: 'hf-rag-pleias', name: 'RAG with Pleias', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://huggingface.co/spaces/edouardlgp/Rag_with_Pleias',
    desc: 'An experiment combining retrieval and language models for grounded answers.' },
  { id: 'hf-offline-survey', name: 'Offline Survey Analysis', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://huggingface.co/spaces/edouardlgp/offline_data_analysis',
    desc: 'Explores privacy conscious analysis of sensitive survey data in an offline environment.' },
  { id: 'hf-proposal-drafter', name: 'Proposal Drafter Space', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://huggingface.co/spaces/edouardlgp/proposal_drafter',
    desc: 'A CrewAI experiment for supporting proposal development.' },
  // Build tools and inspiration
  { id: 'face-looker', name: 'Face Looker', creator: 'kylan02', category: 'build-tools', url: 'https://github.com/kylan02/face_looker',
    desc: "The open source inspiration for Saber's cursor following portrait and its many carefully directed glances." },
  { id: 'claude-code', name: 'Claude Code', creator: 'Anthropic', category: 'build-tools', url: 'https://code.claude.com/docs/en/overview',
    desc: 'The coding assistant used for much of the original vibe coding adventure.' },
  { id: 'openai-codex', name: 'OpenAI Codex', creator: 'OpenAI', category: 'build-tools', url: 'https://developers.openai.com/codex',
    desc: 'A coding agent used to inspect, refine and test the application.' },
  { id: 'kimi-k26', name: 'Kimi K2.6', creator: 'Moonshot AI', category: 'build-tools', url: 'https://platform.kimi.com/docs/guide/kimi-k2-6-quickstart',
    desc: 'The active language model for focused chat and data retrieval in this prototype.' },
  { id: 'kimi-k3', name: 'Kimi K3', creator: 'Moonshot AI', category: 'build-tools', url: 'https://platform.kimi.com/docs/introduction',
    desc: 'A newer Moonshot model included as a reference. It is not the active production model for this application.' },
  { id: 'xirp', name: 'Xirp by Spotify', creator: 'Spotify', category: 'build-tools', url: 'https://xirp.spotify.com/',
    desc: 'A vendor neutral environment for moving between coding agents while keeping project context.' },
  // Creative Side Projects (rendered with the music-card treatment)
  { id: 'intlmatters-resource', name: 'International Matters', creator: 'Saber and Comperi', category: 'creative', url: 'https://youtube.com/@internationalmattermusic?si=GASdqYt905y2pNkl',
    desc: 'A musical side project bringing together sounds, mixes and discoveries from different parts of the world.', linkLabel: 'Listen on YouTube', music: true },
  { id: 'comperi-resource', name: 'Comperi', creator: 'Comperi', category: 'creative', url: 'https://on.soundcloud.com/TkCxhBABopUuaZk90C',
    desc: 'A seriously talented musical collaborator whose ears and skills I shamelessly borrow whenever the mix needs saving.', linkLabel: 'Listen on SoundCloud', music: true, collaborator: true },
  { id: 'vercel-resource', name: 'Temporary live website', creator: 'Saber', category: 'creative', url: 'https://outside-ochre.vercel.app/',
    desc: "The current public version of Saber's UN data and report explorer.", linkLabel: 'Open the live project', music: true },
];

let activeResourceFilter = 'all';

function renderResourceFilters() {
  const el = document.getElementById('resourceFilters');
  el.innerHTML = RESOURCE_CATEGORIES.map(([key, label]) => `
    <button type="button" class="resource-filter-btn${key === activeResourceFilter ? ' active' : ''}" data-filter="${key}" aria-pressed="${key === activeResourceFilter}">${escapeHtml(label)}</button>
  `).join('');
  el.querySelectorAll('.resource-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeResourceFilter = btn.dataset.filter;
      renderResourceFilters();
      renderResourceGrid();
    });
  });
}

function resourceWaveform() {
  return `<div class="waveform" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<span style="height:${5 + ((i * 29) % 14)}px"></span>`).join('')}</div>`;
}

function renderResourceGrid() {
  const el = document.getElementById('resourceGrid');
  const list = activeResourceFilter === 'all' ? RESOURCE_ENTRIES : RESOURCE_ENTRIES.filter(r => r.category === activeResourceFilter);
  el.innerHTML = list.map(r => {
    const categoryLabel = (RESOURCE_CATEGORIES.find(c => c[0] === r.category) || [, r.category])[1];
    if (r.music) {
      return `
        <a class="project-card music-card" id="${r.id}" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">
          <span class="proj-kind"><span class="play-icon" aria-hidden="true">&#9654;</span> ${escapeHtml(categoryLabel)}</span>
          <strong>${escapeHtml(r.name)}</strong>
          <small>${escapeHtml(r.desc)}</small>
          ${resourceWaveform()}
          <span class="ext-link">${escapeHtml(r.linkLabel || 'Open link')}<span class="ext-indicator" aria-hidden="true">&#8599;</span></span>
          ${r.collaborator ? `<div class="collaborator-credit">Comperi is a collaborator on International Matters, not a solo Saber project. Full credit where it's due.</div>` : ''}
        </a>`;
    }
    return `
      <a class="project-card" id="${r.id}" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">
        <span class="proj-kind">${escapeHtml(categoryLabel)}</span>
        <strong>${escapeHtml(r.name)}</strong>
        <small>${escapeHtml(r.desc)}${r.creator ? ` &middot; ${escapeHtml(r.creator)}` : ''}</small>
        <span class="ext-link" style="margin-top:0.5rem;">Open<span class="ext-indicator" aria-hidden="true">&#8599;</span></span>
      </a>`;
  }).join('');
}

// "Claude Code" / "Codex" / "Kimi K2.6" in the intro scroll to the Resources
// section, switch to the Build tools filter, and land on that exact card.
function openToolResource(id) {
  activeResourceFilter = 'build-tools';
  renderResourceFilters();
  renderResourceGrid();
  const card = document.getElementById(id);
  const section = document.getElementById('resourcesSection');
  if (!section) return;
  const behavior = PREFERS_REDUCED_MOTION ? 'auto' : 'smooth';
  (card || section).scrollIntoView({ behavior, block: 'start' });
  if (card) { card.setAttribute('tabindex', '-1'); card.focus(); }
}

document.addEventListener('click', (e) => {
  const toolBtn = e.target.closest('.about-link-tool');
  if (toolBtn && toolBtn.dataset.toolTarget) {
    e.preventDefault();
    openToolResource(toolBtn.dataset.toolTarget);
    return;
  }
  const internalBtn = e.target.closest('.about-link-internal');
  if (internalBtn && internalBtn.dataset.target) {
    e.preventDefault();
    openExpandableAndFocus(internalBtn.dataset.target);
  }
});

// ---------- Init ----------
function renderAbout() {
  document.getElementById('aboutIntro').innerHTML = ABOUT_INTRO_HTML;
  renderCareerList();
  renderResourceFilters();
  renderResourceGrid();
  initCvButton();
  tryOpenHashExpandable();
}
renderAbout();
