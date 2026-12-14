// ===================== About tab: sections 0 to 7 =====================
// Saber's "Rewrite the About tab" brief (December 2026). This file holds the
// words and builds the page; static/js/about-motion.js adds the movement
// (MOTION.md section 13). Every count on this page is read from the same
// data the chat and the Dashboard use - /api/sources (reports_catalog.json
// and reports_cache/), the Dashboard's own source list
// (window.DASHBOARD_SOURCES, from dashboard-story.js), /api/dashboard-stats
// and /api/datacommons - and a counter whose data is missing is hidden.
// Agency names are plain text: no agency images of any kind on this tab.
//
// Loads after index.html's inline script (escapeHtml, PREFERS_REDUCED_MOTION).

(function () {
  'use strict';
  var esc = typeof escapeHtml === 'function' ? escapeHtml : function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  function ext(url, label, cls) {
    return '<a class="' + (cls || 'ext-link') + '" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) +
      '<span class="ext-indicator" aria-hidden="true">&#8599;</span></a>';
  }

  // ---------- 0 · Hero ----------
  // The departure-board greeting (about-motion.js flips through these).
  // TODO(Saber): please check the Mandarin and Arabic lines with a native
  // speaker before they go anywhere official.
  var GREETINGS = [
    { text: "Hello, I'm Saber", lang: 'en', dir: 'ltr' },
    { text: 'Ciao a tutti, sono Saber', lang: 'it', dir: 'ltr' },
    { text: "Salut tout le monde, c'est Saber", lang: 'fr', dir: 'ltr' },
    { text: '大家好，我是 Saber', lang: 'zh', dir: 'ltr' }, // TODO(Saber): check the Mandarin
    { text: 'مرحبا، أنا صابر', lang: 'ar', dir: 'rtl' }      // TODO(Saber): check the Arabic
  ];
  window.ABOUT_GREETINGS = GREETINGS;

  // ---------- 1 · What I'm trying to do ----------
  var STATIONS = [
    { key: 'pdfs', icon: '📚', name: 'PDFs', line: 'The UN publishes brilliant data. Mostly in 200-page PDFs.' },
    { key: 'pipes', icon: '🔌', name: 'Pipes', line: 'Some of it is live. Most people never find the door.' },
    { key: 'think', icon: '🧠', name: 'Thinking', line: 'An AI model fetches and reads. It does not make things up.' },
    { key: 'answer', icon: '💬', name: 'Answer', line: 'You get the number, the year, and where it came from.' }
  ];
  var PRINCIPLES = [
    ['🧾', 'Official sources only.', "UN agencies' own sites, reports and APIs."],
    ['🔍', 'Every number shows its receipt.', 'Source, year, and what it leaves out.'],
    ['🙅', "AI fetches, it doesn't invent.", "If the data isn't there, the chat says so."]
  ];

  // ---------- 2 · The story so far ----------
  var BEATS = [
    ['Roots.', 'Born in Tunisia, grew up between Italy and France. Three languages at the dinner table, sometimes in one sentence.'],
    ['Studies.', 'Lyon, Toronto, Copenhagen, Taiwan. Most of what I know came from moving between people, places and slightly overambitious digital projects.'],
    // Round 4, step 7: longer, with the projects Saber named (version A of two drafts).
    ['The UN years.', 'More than six years at UNHCR across information management, data, CRM, knowledge management, business intelligence and AI. In practice: building data from scratch, setting up a CRM and knowledge management tools, running AI projects, and testing AI pilots as an Innovation Fellow. The point was never technology for its own sake. It was helping colleagues find, understand and use information, faster.'],
    ['Off the clock.', 'I mentor learners at ReDI School. I test software and hardware for fun, get overly invested in open source, and will happily spend an evening adjusting a sound system that already sounded fine.'],
    ['Lately.', 'The first three months of this year in Taiwan: Mandarin classes and a search for wild hot springs. Also still collecting bruises at BJJ tournaments, with varying levels of dignity.']
  ];
  // The route, in order. Only the place names are claimed.
  // The route on the map, in order (round 3, step 7). Each stop's period and
  // line come from Saber's own text on this page; no date is added.
  // Round 4, step 5: Saber's order. Tunisia, Italy, France (Lyon), Toronto,
  // Shenzhen, Copenhagen, Taiwan (Shenzhen after Toronto, before Denmark).
  var STOPS = [
    { name: 'Tunisia', when: 'The beginning', line: 'Born in Tunisia, grew up between Italy and France.' },
    { name: 'Italy', when: 'The beginning', line: 'Three languages at the dinner table, sometimes in one sentence.' },
    { name: 'France (Lyon)', when: '2013 to 2017', line: 'Bachelor of Business Administration, IAE Lyon School of Management, Université Jean Moulin Lyon 3.' },
    { name: 'Canada (Toronto)', when: 'During the bachelor programme', line: 'Exchange year, University of Toronto.' },
    { name: 'Shenzhen (China)', when: '2017', line: 'International Sales Consultant, Yohi Brothers. Lived in the Chinese Silicon Valley.' },
    { name: 'Denmark (Copenhagen)', when: '2017 to 2019', line: 'Master of Science, Copenhagen Business School.' },
    { name: 'Taiwan', when: '2019 and recent return', line: 'Mandarin learner and guest lecturer, Tunghai University.' }
  ];
  window.ABOUT_STOPS = STOPS;

  // ---------- Boarding passes (round 4: in the journey, with Saber's wording) ----------
  var LANES = [['all', 'All'], ['study', 'Study'], ['work', 'Work'], ['un', 'UN'], ['side', 'Side quests']];
  var LANE_LABEL = { study: 'Study', work: 'Work', un: 'UN', side: 'Side quest' };
  // Round 4, step 6: Saber's order and wording (spelling and grammar only).
  // Each pass keeps its real date, title and organisation, and its links.
  // `leg` is the flight it drives on the journey map (stop indices, above);
  // `at` is where it happens when there is no flight. After Taiwan, the
  // plane goes back and forth between Copenhagen and Taiwan, pass by pass.
  var UNHCR_LINK = { label: 'Visit UNHCR', url: 'https://www.unhcr.org/' };
  var PASSES = [
    { id: 'roots', when: 'The beginning', role: 'Life', where: 'Tunisia, Italy and France', lane: 'side', leg: [0, 1], links: [],
      note: 'Born in Tunisia, raised in Italy and seasoned in France. In between, three cultures with great food.' },
    { id: 'eduLyon', when: '2013 to 2017', role: 'Bachelor of Business Administration', where: 'IAE Lyon School of Management, Université Jean Moulin Lyon 3', lane: 'study', leg: [1, 2],
      note: 'Struggling with math and microeconomics.', links: [{ label: 'Visit IAE Lyon', url: 'https://iae.univ-lyon3.fr/' }] },
    { id: 'uToronto', when: 'During the bachelor programme', role: 'Exchange year', where: 'University of Toronto', lane: 'study', leg: [2, 3],
      note: 'Freezing in Canada while studying nudging and marketing behaviour.', links: [{ label: 'Visit the University of Toronto', url: 'https://www.utoronto.ca/' }] },
    { id: 'china', when: '2017', role: 'International Sales Consultant', where: 'Yohi Brothers, Shenzhen', lane: 'work', leg: [3, 4], links: [],
      note: 'Lived and breathed the Chinese Silicon Valley experience, exploring the biggest tech market in the world every weekend.' },
    { id: 'cbs', when: '2017 to 2019', role: 'Master of Science', where: 'Copenhagen Business School', lane: 'study', leg: [4, 5],
      note: 'IT Management and AI applications. Started working on AI applications before it was a gimmick and a flex on LinkedIn.',
      links: [{ label: 'Visit Copenhagen Business School', url: 'https://www.cbs.dk/' }] },
    { id: 'gavdi', when: '2018', role: 'Assistant Consultant', where: 'GAVDI', lane: 'work', at: 5, links: [],
      note: 'Learned the ERP and consultancy experience 101.' },
    { id: 'cbsDigitalAnalyst', when: '2018 to 2019', role: 'Digital Analyst', where: 'Copenhagen Business School', lane: 'work', at: 5, links: [],
      note: 'Worked with the Danish Ministry of Foreign Affairs on digital marketplace assessments.' },
    { id: 'chromologics', when: '2019', role: 'Business Developer', where: 'Chromologics', lane: 'work', at: 5,
      note: 'Started to tackle the entrepreneurship adventure in a biotech.', links: [{ label: 'Visit Chromologics', url: 'https://chromologics.com/' }] },
    { id: 'taiwan', when: '2019 and recent return', role: 'Mandarin learner and guest lecturer', where: 'Tunghai University', lane: 'study', leg: [5, 6],
      note: 'Learned Mandarin and reached A2 level while also giving AI lectures.', links: [{ label: 'Visit Tunghai University', url: 'https://eng.thu.edu.tw/' }] },
    { id: 'unhcr', when: '2020 to 2023', role: 'Assistant Information Manager', where: 'UNHCR', lane: 'un', leg: [6, 5], links: [UNHCR_LINK],
      note: 'Landed my dream job and started the UN adventure, applying data from scratch and building up capacity, CRM and knowledge management tools.' },
    { id: 'masterZ', when: '2022', role: 'Diploma in Blockchain and Digital Assets', where: 'Master Z', lane: 'study', leg: [5, 6], links: [],
      note: 'Learned the inside-out functioning of blockchain technology and how digital assets actually work.' },
    { id: 'redi', when: '2020 to 2026', role: 'Career Coach and Mentor', where: 'ReDI School of Digital Integration', lane: 'side', leg: [6, 5],
      note: 'Giving back by helping women get into tech.', links: [{ label: 'Explore ReDI career support', url: 'https://www.redi-school.org/our-career-support' }] },
    { id: 'innovationFellowship', when: '2023 to 2024', role: 'UNHCR Innovation Fellow', where: 'UNHCR Innovation Fellowship', lane: 'un', leg: [5, 6],
      note: 'Bringing innovation to the humanitarian world by tackling prototype projects.',
      links: [{ label: 'Explore the Innovation Fellowship', url: 'https://www.unhcr.org/innovation/unhcr-innovation-fellowship' }] },
    { id: 'boxing', when: '2023 to 2024', role: 'Boxing and Fitness Coach', where: 'UN City Gym, Copenhagen', lane: 'side', leg: [6, 5], links: [],
      note: 'Coached at the UN City Gym.' },
    { id: 'imo', when: '2023 to April 2026', role: 'Information Management Officer (Digital)', where: 'UNHCR', lane: 'un', leg: [5, 6], links: [UNHCR_LINK],
      note: "Went further and led the whole section's work on digitalisation, from CRM to automation to data." },
    { id: 'bjj', when: 'Ongoing', role: 'Competitor and learner', where: 'Brazilian Jiu Jitsu (BJJ)', lane: 'side', leg: [6, 5], links: [],
      note: 'Just trying to get 1% stronger, and collecting bruises on the way.' },
    { id: 'intlMatters', when: 'Ongoing side project', role: 'Music from around the world', where: 'International Matters with Comperi', lane: 'side', leg: [5, 6],
      note: "Wanted to bring in the international side of music. Music connects us all, so let's listen to tracks from around the world.",
      links: [{ label: 'Listen to International Matters', url: 'https://youtube.com/@internationalmattermusic?si=GASdqYt905y2pNkl' },
              { label: 'Discover Comperi on SoundCloud', url: 'https://on.soundcloud.com/TkCxhBABopUuaZk90C' }] },
    { id: 'vibeCoding', when: 'Current experiment', role: 'UN MCP Chat', where: 'Personal open source project', lane: 'side', leg: [6, 5],
      note: 'Working on this project since the summer, to further develop how APIs and an MCP network could work in the UN sphere.',
      links: [{ label: 'Open the temporary live website', url: 'https://outside-ochre.vercel.app/' },
              { label: 'View the GitHub repository', url: 'https://github.com/saibod/MCP-UN' }] },
    // The last pass: what comes next (Saber, round 4: "New role coming soon").
    { id: 'next', when: 'Coming soon', role: 'Next: new opportunities in the tech space.', where: 'New role coming soon', lane: 'work', leg: [5, 6], links: [] }
  ];
  window.ABOUT_PASSES = PASSES;

  // ---------- 4 · The other soundtrack ----------
  var YT = 'https://youtube.com/@internationalmattermusic?si=GASdqYt905y2pNkl';
  var SC = 'https://on.soundcloud.com/TkCxhBABopUuaZk90C';

  // ---------- 5 · The receipts ----------
  var LIVE_PIPES = [
    { key: 'unhcr', name: 'UNHCR Refugee Statistics API', text: 'Refugees, asylum, IDPs, stateless, demographics, solutions. Free, no key.', host: 'api.unhcr.org', url: 'https://api.unhcr.org/' },
    { key: 'unops', name: 'UNOPS projects via IATI Datastore', text: 'Published aid-activity records for UNOPS (reporting org XM-DAC-41114).', host: 'datastore.iati.cloud', url: 'https://datastore.iati.cloud/' },
    { key: 'dc', name: 'UN System Data Commons', text: "Official indicators from the UN's own data platform. No AI, no curation: the UN's charts as published.", host: '', url: '' }
  ];
  var CREDITS = [
    ['Leaflet', 'https://leafletjs.com/'],
    ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
    ['© CARTO basemap', 'https://carto.com/attributions'],
    ['Natural Earth outlines (public domain)', 'https://www.naturalearthdata.com/'],
    ['flag-icons (MIT licence)', 'https://github.com/lipis/flag-icons'],
    ['Chart.js', 'https://www.chartjs.org/'],
    ['Original illustrations drawn for this site', '']
  ];
  // The build crew. These used to be the "Build tools" cards in section 6.
  // December 2026, two lanes: main.py's KIMI_FAST_MODEL ("kimi-k2.6") routes
  // and writes most answers; KIMI_DEEP_MODEL ("kimi-k3.1-pro") writes only the
  // final answer of comparisons and tricky questions.
  var CREW = [
    { name: 'Claude Code', by: 'Anthropic', url: 'https://code.claude.com/docs/en/overview', text: 'Did most of the original vibe coding. Very patient with my 2 a.m. ideas.' },
    { name: 'OpenAI Codex', by: 'OpenAI', url: 'https://developers.openai.com/codex', text: 'Inspected, refined and tested. The second pair of eyes.' },
    { name: 'Kimi K3.1 Pro', by: 'Moonshot AI', url: 'https://platform.kimi.com/docs/introduction', text: 'The deep lane, called in for comparisons and tricky questions.' },
    { name: 'Kimi K2.6', by: 'Moonshot AI', url: 'https://platform.kimi.com/docs/guide/kimi-k2-6-quickstart', text: 'The fast lane, routes questions and writes most answers.' },
    { name: 'Xirp', by: 'Spotify', url: 'https://xirp.spotify.com/', text: 'For hopping between coding agents without losing the plot.' },
    { name: 'Face Looker', by: 'kylan02', url: 'https://github.com/kylan02/face_looker', text: 'Why my portrait keeps staring at your cursor.' }
  ];

  // ---------- 6 · Borrowed brains and other rabbit holes (every card kept) ----------
  var RESOURCE_CATEGORIES = [
    ['all', 'All'],
    ['un-data', 'UN and humanitarian data'],
    ['reproducible', 'Reproducible analysis'],
    ['humanitarian-ai', 'Humanitarian AI'],
    ['creative', 'Creative Side Projects']
  ];
  var RESOURCE_ENTRIES = [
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
    { id: 'unhcrviz', name: 'Data Literacy and Data Storytelling', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/unhcrviz/',
      desc: 'Turns UNHCR statistics into clearer, reusable charts and data stories.' },
    { id: 'progres-analysis', name: 'Registration Database Analysis', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://github.com/Edouard-Legoupil/proGres-analysis',
      desc: 'Analysis patterns for understanding registration data while keeping reproducibility in view.' },
    { id: 'riddle', name: 'Riddle', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/riddle/',
      desc: 'Tools for parsing and exploring structured data repositories.' },
    { id: 'activityinfo-quality', name: 'Activity Response Monitoring Data Quality', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/ActivtityInfoQuality/',
      desc: 'Checks the quality of response monitoring data before small issues become very large spreadsheets.' },
    { id: 'kobocruncher', name: 'Kobocruncher', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/kobocruncher/',
      desc: 'Turns XLSForm survey structures into organized and reproducible analysis reports.' },
    { id: 'high-frequency-checks', name: 'High Frequency Checks', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/HighFrequencyChecks/',
      desc: 'Finds survey quality issues while data collection is still happening.' },
    { id: 'xlsform-util', name: 'XLSForm Utility', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://unhcr-americas.github.io/XlsFormUtil',
      desc: 'Reviews questionnaire encoding before the form reaches the field.' },
    { id: 'survey-designer', name: 'Survey Designer', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://unhcr-americas.github.io/surveyDesigner',
      desc: 'Generates contextualized XLSForm questionnaires from a shared master reference.' },
    { id: 'a2sit', name: 'Admin Level Two Severity Index', creator: 'UNHCR Guatemala', category: 'reproducible', url: 'https://unhcr-guatemala.github.io/A2SIT/',
      desc: 'A reproducible approach to building geographic severity indicators.' },
    { id: 'vuln-score', name: 'Vulnerability Score Calibration', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://unhcr-americas.github.io/VulnerabilityScoreCalibration/',
      desc: 'Tools for testing and calibrating household vulnerability scores.' },
    { id: 'unhcrverse', name: 'UNHCRverse', creator: 'UNHCR', category: 'reproducible', url: 'https://unhcrverse.github.io/unhcrverse/index.html',
      desc: 'An ecosystem of reusable packages and tools for UNHCR related data work.' },
    { id: 'humanitarian-user-group', name: 'Humanitarian User Group', creator: 'Community', category: 'reproducible', url: 'https://humanitarian-user-group.github.io/',
      desc: 'Tutorials and community resources for using R in humanitarian contexts.' },
    { id: 'graveler', name: 'Graveler', creator: 'Edouard Legoupil', category: 'reproducible', url: 'https://edouard-legoupil.github.io/graveler/',
      desc: 'A starter structure for building humanitarian dashboards quickly and consistently.' },
    { id: 'reproducibility', name: 'Reproducibility for Humanitarian Analysis', creator: 'UNHCR Americas', category: 'reproducible', url: 'https://github.com/unhcr-americas/reproducibility',
      desc: 'A practical introduction to making humanitarian analysis easier to repeat, review and trust.' },
    { id: 'proposal-drafter', name: 'Proposal Drafter', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/proposal_drafter',
      desc: 'An experiment using agents to support project proposal drafting.' },
    { id: 'causal-layer', name: 'Causal Layer Analysis', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/CausalLayerAnalysis',
      desc: 'Explores how agents can support structured analysis of underlying causes and assumptions.' },
    { id: 'excom76', name: 'Meeting Summarisation', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/excom76',
      desc: 'An experiment in turning long meetings into structured, useful summaries.' },
    { id: 'ai-app-template', name: 'AI Application Template', creator: 'Edouard Legoupil', category: 'humanitarian-ai', url: 'https://github.com/Edouard-Legoupil/ai_app_template',
      desc: 'A starter repository for testing AI application ideas without rebuilding every button from zero.' },
    { id: 'unhcr-reports-explorer', name: 'UNHCR Reports Explorer', creator: 'Matheus Hardt', category: 'humanitarian-ai', url: 'https://matheus-hardt.github.io/unhcrreports',
      desc: 'Explores forced displacement statistics with support from language models.' },
    { id: 'iati-analysis', name: 'IATI Analysis', creator: 'Edouard Legoupil', category: 'un-data', url: 'https://edouard-legoupil.github.io/iati/',
      desc: 'Makes aid transparency data easier to explore and explain.' },
    { id: 'fts-analysis', name: 'OCHA Financial Tracking Analysis', creator: 'Edouard Legoupil', category: 'un-data', url: 'https://edouard-legoupil.github.io/ftsAnalysis/',
      desc: 'Tools for exploring humanitarian funding data from the OCHA Financial Tracking Service.' },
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
    { id: 'intlmatters-resource', name: 'International Matters', creator: 'Saber and Comperi', category: 'creative', url: YT,
      desc: 'A musical side project bringing together sounds, mixes and discoveries from different parts of the world.', linkLabel: 'Listen on YouTube', music: true },
    { id: 'comperi-resource', name: 'Comperi', creator: 'Comperi', category: 'creative', url: SC,
      desc: 'A seriously talented musical collaborator whose ears and skills I shamelessly borrow whenever the mix needs saving.', linkLabel: 'Listen on SoundCloud', music: true, collaborator: true },
    { id: 'outside-resource', name: 'Outside', creator: 'Comperi', category: 'creative', url: 'https://outside.am/',
      desc: 'Comperi is the DJ, and Outside is where you can explore more music projects.', linkLabel: 'Explore Outside', music: true },
    { id: 'vercel-resource', name: 'Temporary live website', creator: 'Saber', category: 'creative', url: 'https://outside-ochre.vercel.app/',
      desc: 'The current public version of UN MCP Chat, the UN data and report explorer.', linkLabel: 'Open the live project', music: true }
  ];
  window.ABOUT_RESOURCES = RESOURCE_ENTRIES;

  // ---------- the section shell ----------
  // Round 5: numbered like the Dashboard ("3 · Where they come from"). An
  // expandable section (6 and 7) is closed by default: its heading row is a
  // real button with aria-expanded; closed content is inert (not focusable);
  // a one-line teaser shows while it is closed.
  function section(n, id, title, body, extraCls, teaser) {
    var num = n ? '<span class="ds-n">' + n + ' · </span>' : '';
    var name = ' data-ab-name="' + esc(title.replace(/\.$/, '')) + '"';
    if (teaser == null) {
      return '<section class="ab-sec' + (extraCls ? ' ' + extraCls : '') + '" id="' + id + '" aria-labelledby="' + id + 'H"' + name + '>' +
        '<h2 class="ab-head" id="' + id + 'H">' + num + esc(title) + '</h2>' + body + '</section>';
    }
    return '<section class="ab-sec ab-exp' + (extraCls ? ' ' + extraCls : '') + '" id="' + id + '" aria-labelledby="' + id + 'H"' + name + '>' +
      '<h2 class="ab-head" id="' + id + 'H"><button type="button" class="ab-exp-btn" aria-expanded="false" aria-controls="' + id + 'Body">' +
      num + '<span class="ab-exp-title">' + esc(title) + '</span><span class="ab-exp-icon" aria-hidden="true">+</span></button></h2>' +
      '<p class="ab-exp-teaser">' + esc(teaser) + '</p>' +
      '<div class="ab-exp-body" id="' + id + 'Body" inert><div class="ab-exp-inner">' + body + '</div></div></section>';
  }

  // ---------- Round 8: About is two views, "About the Project" and "About Me" ----------
  // The shared Saber header stays above both; a pair of tabs (setView, below)
  // switches between them. #about opens the project, #about-me opens Saber's side.

  // The two tabs, under the shared header.
  function viewTabs() {
    var T = [['project', 'abTabProject', 'abViewProject', 'About the Project', 'What UN MCP is, how it works and where its data comes from.'],
      ['me', 'abTabMe', 'abViewMe', 'About Me', 'The person behind it, and My Journey.']];
    return '<div class="ab-views" role="tablist" aria-label="About">' + T.map(function (t, i) {
      return '<button type="button" class="ab-view-tab" role="tab" id="' + t[1] + '" data-view="' + t[0] + '" aria-controls="' + t[2] + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' +
        '<span class="ab-view-k">' + esc(t[3]) + '</span><span class="ab-view-d">' + esc(t[4]) + '</span></button>';
    }).join('') + '</div>';
  }
  // The way across at the end of each view.
  function crossLink(to, label) {
    return '<p class="ab-cross"><button type="button" class="cta-secondary ab-cross-btn" data-view-go="' + to + '">' + esc(label) + ' <span aria-hidden="true">→</span></button></p>';
  }

  // ===== About the Project =====
  // Intro: the flight (round 7). One plane on one curved route, Question -> UN Data -> Answer.
  // It flies once when the figure is first seen (about-motion.js, "flight").
  // Labels never move; reduced motion shows the plane landed and every stop lit.
  function hero() {
    var STOPS = [['Question', 'You ask about a country, a topic or a figure.', 60, 150],
      ['UN Data', 'The site looks through official UN reports and agency data.', 320, 55],
      ['Answer', 'You get an explanation, with its sources linked.', 580, 150]];
    var stops = STOPS.map(function (st, i) {
      return '<g class="ab-fl-stop" data-i="' + i + '"><circle class="ab-fl-halo" cx="' + st[2] + '" cy="' + st[3] + '" r="13"/>' +
        '<circle class="ab-fl-dot" cx="' + st[2] + '" cy="' + st[3] + '" r="6"/></g>';
    }).join('');
    var legend = STOPS.map(function (st, i) {
      return '<li class="ab-fl-step" data-i="' + i + '"><span class="ab-fl-n" aria-hidden="true">' + (i + 1) + '</span><strong>' + esc(st[0]) + '</strong><span>' + esc(st[1]) + '</span></li>';
    }).join('');
    return '<section class="ab-sec ab-hero ab-flight-sec" id="abHero" aria-labelledby="abHeroH" data-ab-name="About the Project">' +
      '<h2 class="ab-head ab-view-title" id="abHeroH">About the Project</h2>' +
      '<p class="ab-lede">UN MCP makes public United Nations information easier to explore, understand and verify through conversational AI and structured institutional data.</p>' +
      '<figure class="ab-flight" aria-label="How a question travels: from your question, to UN data, to an answer with sources.">' +
      '<svg class="ab-fl-svg" viewBox="0 0 640 190" focusable="false" aria-hidden="true">' +
      '<path class="ab-fl-route" d="M60 150 Q320 -40 580 150"/>' + stops +
      '<g class="ab-fl-plane" transform="translate(60 150)"><path d="M-9 -3 L4 -3 L10 0 L4 3 L-9 3 L-6 0 Z M-2 -3 L-6 -10 L-3 -10 L3 -3 Z M-2 3 L-6 10 L-3 10 L3 3 Z"/></g>' +
      '</svg>' +
      '<ol class="ab-fl-legend">' + legend + '</ol></figure>' +
      '<p class="ab-disclaimer">A personal project. Not an official UN product, and not endorsed by any UN agency.</p>' +
      // Round 6, Part F: the way into the Chat, beside the way to reach me.
      '<p class="ab-cta-row"><a class="cta-primary ask-open" href="#chat">Ask the UN’s data <span aria-hidden="true">→</span></a>' +
      '<a class="cta-secondary" href="mailto:saibo.mj@outlook.com">Message me</a></p>' +
      '</section>';
  }

  // A1 · why the project exists
  function why() {
    return section(null, 'abWhy', 'Making UN information easier to understand.',
      '<p class="ab-sub">UN information is public, but it is spread across reports, datasets, institutional repositories and agency websites, so it can be difficult to find, compare and verify.</p>' +
      '<p class="ab-sub">UN MCP brings these official sources together in one research experience, and uses AI to help people explore the information, understand trends and put findings into context.</p>');
  }

  // A2 · how the system works. The workflow diagram (round 5, "The same trip, as the
  // code sees it"; moved out of the curtain in round 8) is now HTML, so it can be
  // centred and laid out in a row on wide screens and a column on phones. Every
  // node is a real step in main.py; get_refugee_population is one of its tools.
  var FLOW = [['You', 'your question'], ['Kimi', 'picks a tool'], ['Tool', 'get_refugee_population', true],
    ['UN data', 'UNHCR API or report library'], ['Answer', 'number, chart, source, year']];
  function flowDiagram() {
    // Each arrow is drawn twice: a quiet one, and a blue one on top whose opacity fades in when it lights.
    var shape = '<path class="wf-a-line" d="M3 6 H27"/><path class="wf-a-head" d="M23 1.5 L29 6 L23 10.5"/>';
    var arrow = '<li class="wf-arrow" role="presentation" aria-hidden="true"><span class="wf-a-box">' +
      '<svg class="wf-a wf-a-base" viewBox="0 0 32 12" focusable="false">' + shape + '</svg>' +
      '<svg class="wf-a wf-a-lit" viewBox="0 0 32 12" focusable="false">' + shape + '</svg></span></li>';
    return '<ol class="wf" id="abFlow" role="list" aria-label="The same trip, as the code sees it: your question goes to Kimi, Kimi picks a tool such as get_refugee_population, the tool asks the UNHCR API or the report library, and the answer comes back with the number, a chart, the source and the year.">' +
      FLOW.map(function (n, i) {
        var sub = n[2] ? '<code class="wf-code">' + esc(n[1]).replace('_population', '_<wbr>population') + '</code>' : esc(n[1]);
        return (i ? arrow : '') + '<li class="wf-node" data-i="' + i + '"><span class="wf-t">' + esc(n[0]) + '</span><span class="wf-s">' + sub + '</span></li>';
      }).join('') + '</ol>';
  }
  function how() {
    var steps = [
      ['You ask a question', 'in everyday language, about a country, a topic or a figure. Follow-up questions keep the recent conversation as context.'],
      ['The AI reads it', 'A fast language model (Kimi K2.6, by Moonshot AI, with its thinking switched off) works out what is being asked. Comparisons and tricky questions call in a deeper model (Kimi K3.1 Pro) to write the final answer.'],
      ['It picks a tool', 'Each tool asks one official source one kind of question: <code class="cu-chip">get_refugee_population</code>, for example, asks the UNHCR API for refugee figures by country of origin and year. The sourced figures shown on Explore Data are checked first, official UN websites last.'],
      ['The tool retrieves the data', 'from the UNHCR Refugee Statistics API or UNOPS project data on the IATI Datastore at that moment, from the library of official reports (<span data-ab-count="lib">over 130 reports</span>), or from a weekly copy of selected UN Data Commons indicators. The numbers come from these sources, not from the model’s memory.'],
      ['You get the answer', 'with the relevant figures, a chart when the data allows, the reporting year, and links to the sources the tools actually used.']
    ];
    return section(null, 'abHow', 'How the system works',
      '<h3 class="ab-sub-h wf-h" id="abFlowH">The same trip, as the code sees it</h3>' + flowDiagram() +
      '<ol class="ab-steps ab-steps-5">' + steps.map(function (st, i) {
        return '<li class="ab-step"><span class="ab-step-n" aria-hidden="true">' + (i + 1) + '</span><h4 class="ab-step-h">' + esc(st[0]) + '</h4><p>' + st[1] + '</p></li>';
      }).join('') + '</ol>' +
      // Round 5, Part D: "How does it work? Behind the curtain" (curtain.js fills it when opened): the toolbox and the library.
      '<div class="ab-curtain-host" id="abCurtainHost"></div>');
  }

  // A3 · data and sources: the same three kinds the Source Library marks (Live, Cached, Fetched on request).
  // Counts from /api/sources when it answers (renderSourceCounts below).
  function sourcesSec() {
    return section(null, 'abSources', 'Data and sources',
      '<ul class="ab-src-cats">' +
      '<li class="ab-src-cat"><h3 class="ab-step-h">Live data connectors</h3><p>Asked at the moment you ask: the UNHCR Refugee Statistics API, UNOPS project data published to the IATI Datastore and, only when nothing else covers the question, a search of official UN websites.</p></li>' +
      '<li class="ab-src-cat"><h3 class="ab-step-h">Cached reports and documents</h3><p><span data-ab-count="cached">Most of the reports in the library</span> are stored here in full, so they can be searched and quoted at once. A stored report describes the period it covers, not today. Selected UN Data Commons indicators are a weekly copy, so they are cached too.</p></li>' +
      '<li class="ab-src-cat"><h3 class="ab-step-h">Other official UN publications</h3><p><span data-ab-count="request">Some catalogued documents</span> are read from the agency’s own website when a question needs them. The library covers <span data-ab-count="agencies">UNHCR, UNOPS, UNICEF, WHO, UNFPA and UNEP</span>.</p></li>' +
      '</ul>' +
      '<p class="ab-sub">Coverage varies: most reports come from a few agencies, and many UN bodies are not covered at all. The Source Library lists every document and marks it Live, Cached or Fetched on request.</p>' +
      '<p class="ab-cta-row"><a class="cta-secondary" href="#sources" onclick="return navTo(event, \'sources\')">Open the Source Library <span aria-hidden="true">→</span></a></p>');
  }

  // A4 · accuracy and limitations
  function accuracy() {
    var items = [
      'Answers depend on the documents and data available to the site. If something is not in them, the chat should say so rather than guess.',
      'Reporting periods differ between agencies, so two figures for "2025" can cover different months.',
      'Historical statistics are not live totals: a report describes the year it covers.',
      'Some numbers are calculated from reported figures. On Explore Data these are marked †, with the sum shown.',
      'Cached documents and the weekly data copy can be older than what the agency publishes today.',
      'Agencies use different definitions and methods, so similar-sounding figures are not always comparable.',
      'AI-generated answers can contain errors, even when the data behind them is right.',
      'For important research or decisions, check the original document. Every answer links to it.'
    ];
    return section(null, 'abAccuracy', 'Accuracy and limitations',
      '<div class="ab-accuracy"><ul class="ab-acc-list">' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<p class="ab-acc-note"><strong>UN MCP is a personal project, not an official United Nations product,</strong> and it is not endorsed by any UN agency. If you spot a mistake, please <a href="mailto:saibo.mj@outlook.com?subject=Possible%20data%20issue%20on%20the%20UN%20data%20explorer">tell me</a> and I will fix it.</p></div>');
  }

  // A5 · project links (the verified ones only: the repository and the email address).
  function project() {
    return '<section class="ab-sec ab-project" id="abProject" aria-labelledby="abProjectH" data-ab-name="Project links">' +
      '<h2 class="ab-head" id="abProjectH">Project links</h2>' +
      '<ul class="ab-links">' +
      '<li><a class="ab-btn ab-btn-quiet" href="https://github.com/saibod/MCP-UN" target="_blank" rel="noopener noreferrer">The code on GitHub<span class="ext-indicator" aria-hidden="true">&#8599;</span></a></li>' +
      '<li><a class="ab-btn ab-btn-quiet" href="mailto:saibo.mj@outlook.com">Questions and corrections by email</a></li></ul>' +
      '</section>';
  }

  // ===== About Me =====
  // The introduction. The portrait is the shared header's, above the tabs (not repeated).
  // Every sentence is Saber's own material from this page: the lede of round 7, "The UN
  // years", the stations of round 2, the vibe-coding pass and the mission's closing line.
  function meIntro() {
    return '<section class="ab-sec ab-hero ab-me" id="abMe" aria-labelledby="abMeH" data-ab-name="About Me">' +
      '<h2 class="ab-head ab-view-title" id="abMeH">About Me</h2>' +
      '<p class="ab-lede">Hello, I’m Saber. I built UN MCP to make United Nations data and institutional research easier to access, explore and understand.</p>' +
      '<p class="ab-sub">Six years of UN data work, one personal side project, and an unreasonable number of open browser tabs.</p>' +
      '<p class="ab-sub">At UNHCR I worked across information management, data, knowledge management and AI. The UN publishes brilliant data, mostly in 200-page PDFs, scattered across addresses that mostly UN people know how to find. I have been working on UN MCP since the summer, to explore how APIs and an MCP network could work in the UN sphere. It is built for anyone who hears “refugee crisis” and wants to see the real numbers, not the ones that come from an opinion or a feeling.</p>' +
      '</section>';
  }

  function mission() {
    var st = STATIONS.map(function (s, i) {
      var vis = '';
      if (s.key === 'pdfs') {
        // Round 5 follow-up: a glass funnel (funnel.js). Pages and letters pour in, few come
        // out, into a counter that rolls up to the live report count.
        vis = '<span class="ab-funnel" aria-hidden="true"><canvas class="ab-funnel-canvas"></canvas>' +
          '<svg class="ab-funnel-glass" viewBox="0 0 120 96" focusable="false">' +
          '<path class="ab-fg-body" d="M14 16 L54 72 L54 88 L66 88 L66 72 L106 16 Z"/>' +
          '<path class="ab-fg-shine" d="M24 20 L56 66"/>' +
          '<ellipse class="ab-fg-rim" cx="60" cy="16" rx="46" ry="7"/></svg></span>' +
          '<span class="ab-funnel-out" hidden><span class="ab-funnel-count" aria-hidden="true">0</span><span aria-hidden="true"> reports + live API data</span></span>' +
          '<span class="ab-st-meta sr-only" data-ab-count="reports" hidden></span>';
      } else if (s.key === 'pipes') {
        vis = '<span class="ab-pipes"><span class="ab-pipe-chip">UNHCR API</span><span class="ab-pipe-chip">UNOPS (IATI)</span><span class="ab-pipe-chip">UN Data Commons</span></span>';
      } else if (s.key === 'think') {
        vis = '<canvas class="ab-think ab-think-mx" aria-hidden="true"></canvas>'; // round 5: falling numbers (matrix-thinking.js), same 72px
      } else {
        vis = '<span class="ab-bubble"><span class="ab-bubble-num">117.8 million</span><span class="ab-bubble-chip">UNHCR Global Trends 2025</span></span>';
      }
      return '<li class="ab-station" data-i="' + i + '">' +
        '<span class="ab-st-dot" aria-hidden="true"></span>' +
        '<p class="ab-st-name"><span aria-hidden="true">' + s.icon + '</span> ' + esc(s.name) + '</p>' +
        '<div class="ab-st-vis">' + vis + '</div>' +
        '<p class="ab-st-line">' + esc(s.line) + '</p></li>';
    }).join('');
    var chips = PRINCIPLES.map(function (p) {
      return '<li class="ab-principle" data-ab-reveal><span class="ab-principle-i" aria-hidden="true">' + p[0] + '</span><span><strong>' + esc(p[1]) + '</strong> ' + esc(p[2]) + '</span></li>';
    }).join('');
    return section(1, 'abMission', "What I'm trying to do",
      '<div class="ab-pipe" data-scene="aboutPipe">' +
      '<span class="ab-pipe-track" aria-hidden="true"><span class="ab-pipe-fill"></span><span class="ab-pipe-carrier"><span class="ab-pipe-runner"></span></span></span>' +
      '<ol class="ab-stations">' + st + '</ol></div>' +
      '<p class="ab-mission-line" data-ab-reveal>Turn a 200-page report into a 20-second answer, without losing the footnotes.</p>' +
      '<p class="ab-mission-sub" data-ab-reveal>Plenty of unique reports are scattered across URLs that mostly UN people know how to find. This site finds them, reads them and brings you the answer, with the source and the year.</p>' +
      '<ul class="ab-principles">' + chips + '</ul>' +
      '<p class="ab-closing" data-ab-reveal>Built for anyone who hears “refugee crisis” and wants to see the real numbers, not the ones that come from an opinion or a feeling.</p>' +
      // Part D: "How does it work? Behind the curtain" (curtain.js fills it when opened).
      '<div class="ab-curtain-host" id="abCurtainHost"></div>');
  }

  // Round 4, steps 5 and 6: the journey. One centred, pinned scene: a big map
  // on the left that follows each flight, the boarding passes on the right.
  // Each pass, in turn, comes into place and flies the plane to its place
  // (about-motion.js). Without the scene (reduced motion, no JavaScript) the
  // passes are a plain list.
  function passCard(p) {
    var links = p.links.length ? '<span class="ab-pass-links">' + p.links.map(function (l) { return ext(l.url, l.label); }).join('') + '</span>' : '';
    var where = p.leg ? ' data-from="' + p.leg[0] + '" data-to="' + p.leg[1] + '"' : (p.at != null ? ' data-at="' + p.at + '"' : '');
    return '<li class="ab-pass" data-lane="' + p.lane + '"' + where + ' id="pass-' + p.id + '">' +
      '<div class="ab-pass-main">' +
      '<span class="ab-pass-k">Departure</span>' +
      '<span class="ab-pass-when">' + esc(p.when) + '</span>' +
      '<h3 class="ab-pass-role">' + esc(p.role) + '</h3>' +
      (p.where ? '<p class="ab-pass-org">' + esc(p.where) + '</p>' : '') +
      (p.note ? '<p class="ab-pass-note">' + esc(p.note) + '</p>' : '') +
      '</div>' +
      '<div class="ab-pass-stub"><span class="ab-pass-k">Lane</span><span class="ab-lane ab-lane-' + p.lane + '">' + esc(LANE_LABEL[p.lane]) + '</span>' + links + '</div></li>';
  }
  function journey() {
    var chips = LANES.map(function (l, i) {
      var n = l[0] === 'all' ? PASSES.length : PASSES.filter(function (p) { return p.lane === l[0]; }).length;
      return '<button type="button" class="ab-chip" data-lane="' + l[0] + '" aria-pressed="' + (i === 0) + '">' + esc(l[1]) + ' <span class="ab-chip-n">' + n + '</span></button>';
    }).join('');
    var list = STOPS.map(function (s) { return '<li>' + esc(s.name + ' (' + s.when + '): ' + s.line) + '</li>'; }).join('');
    return section(null, 'abTrip', 'My Journey', '<p class="ab-sub">The places, studies and jobs behind UN MCP, one boarding pass at a time: from Tunisia, Italy and France to UNHCR, and on to this project.</p>' +
      '<div class="ab-chips" id="abJourneyChips" role="group" aria-label="Highlight boarding passes by lane">' + chips + '</div>' +
      // About 24vh of scroll per pass: the journey asks for up to 6 window heights.
      '<div class="ab-journey" id="abJourney" data-scene="aboutJourney" data-sticky data-weight="' + (PASSES.length * 24) + '" data-max-run="6">' +
      '<div class="ab-journey-stage" data-stage>' +
      '<div class="ab-jmap" id="abJourneyMap" role="img" aria-label="A map that follows each flight: ' + esc(STOPS.map(function (s) { return s.name; }).join(', then ')) + ', then back and forth between Copenhagen and Taiwan."></div>' +
      '<div class="ab-jdeck">' +
      '<div class="ab-deck" id="abPassRow" tabindex="0" role="region" aria-label="Boarding passes. Scroll, or use the arrow keys, to go through them.">' +
      '<ol class="ab-pass-list">' + PASSES.map(passCard).join('') + '</ol></div>' +
      '<div class="ab-deck-nav"><button type="button" class="ab-arrow ab-arrow-prev" data-dir="-1" aria-label="Previous boarding pass"><span aria-hidden="true">↑</span></button>' +
      '<span class="ab-deck-count" id="abDeckCount" aria-hidden="true"></span>' +
      '<button type="button" class="ab-arrow ab-arrow-next" data-dir="1" aria-label="Next boarding pass"><span aria-hidden="true">↓</span></button></div>' +
      '</div></div><div class="sc-pin-space" aria-hidden="true"></div></div>' +
      '<ol class="sr-only" aria-label="The places, with when and what">' + list + '</ol>');
  }

  function music() {
    var bars = '';
    // Twelve bars; at rest each holds its own height (no data, just a shape).
    for (var i = 0; i < 12; i++) bars += '<span style="--i:' + i + ';--h:' + (0.3 + ((i * 7) % 10) / 14).toFixed(2) + '"></span>';
    return section(null, 'abMusic', 'The other soundtrack',
      '<div class="ab-music">' +
      '<div class="ab-eq" aria-hidden="true">' + bars + '</div>' +
      '<p class="ab-music-copy" data-ab-reveal>Music is the other side of the story. I work with Comperi through International Matters. Comperi is seriously talented. I quite literally borrow his ears and skills, and together we bring music from all over the world to you. There\'s probably something in there your algorithm forgot to recommend.</p>' +
      '</div>' +
      '<div class="ab-music-cards">' +
      '<a class="ab-card ab-music-card" href="' + esc(YT) + '" target="_blank" rel="noopener noreferrer" data-ab-reveal><strong>International Matters</strong><span>sounds, mixes and discoveries from around the world.</span><span class="ext-link">Listen on YouTube<span class="ext-indicator" aria-hidden="true">&#8599;</span></span></a>' +
      '<a class="ab-card ab-music-card" href="' + esc(SC) + '" target="_blank" rel="noopener noreferrer" data-ab-reveal><strong>Comperi</strong><span>the ears behind the mix.</span><span class="ext-link">Listen on SoundCloud<span class="ext-indicator" aria-hidden="true">&#8599;</span></span></a>' +
      '<a class="ab-card ab-music-card" href="https://outside.am/" target="_blank" rel="noopener noreferrer" data-ab-reveal><strong>Outside</strong><span>Comperi is the DJ, and Outside is where you can explore more music projects.</span><span class="ext-link">Explore Outside<span class="ext-indicator" aria-hidden="true">&#8599;</span></span></a>' +
      '</div>' +
      '<p class="ab-small">The mixes are on SoundCloud, under Comperi.</p>' +
      '<p class="ab-small">Comperi is a collaborator on International Matters, not a solo Saber project. Full credit where it\'s due.</p>', '', 'Comperi, International Matters and Outside');
  }

  function skeleton(label) {
    return '<div class="skeleton"><span class="sr-only">' + esc(label) + '</span><span class="skeleton-bar" aria-hidden="true"></span><span class="skeleton-bar" aria-hidden="true"></span><span class="skeleton-bar" aria-hidden="true"></span></div>';
  }

  function receipts() {
    var stats = [
      ['reports', 'reports'], ['agencies', 'UN agencies'], ['cached', 'read in full'], ['dashboard', 'Dashboard sources'], ['pipes', 'live data pipes']
    ].map(function (s) {
      return '<li class="ab-stat" data-stat="' + s[0] + '" hidden><span class="ab-odo" role="img" aria-label=""></span><span class="ab-stat-label">' + esc(s[1]) + '</span></li>';
    }).join('');
    var pipes = LIVE_PIPES.map(function (p) {
      return '<li class="ab-card ab-live" data-pipe="' + p.key + '">' +
        '<p class="ab-live-status" data-state="loading"><span class="ab-live-dot" aria-hidden="true"></span><span class="ab-live-text">Checking…</span></p>' +
        '<h3 class="ab-card-h">' + esc(p.name) + '</h3><p>' + esc(p.text) + '</p>' +
        (p.host ? '<p class="ab-mono">' + ext(p.url, p.host) + '</p>' : '') + '</li>';
    }).join('') +
      '<li class="ab-card ab-live ab-facets" data-pipe="facets" hidden><h3 class="ab-card-h">Where the Data Commons values come from</h3><ul class="ab-facet-list"></ul></li>';
    return section(3, 'abReceipts', 'The receipts',
      '<p class="ab-sub">Every number on this site comes from somewhere you can check. Here\'s the full list.</p>' +
      '<div class="ab-stats-box" id="abStatsBox"><ul class="ab-stats" id="abStats">' + stats + '</ul>' +
      '<div class="ab-stats-wait" id="abStatsWait">' + skeleton('Counting the sources…') + '</div></div>' +
      '<h3 class="ab-sub-h">Who the numbers come from</h3>' +
      '<div class="ab-const" id="abConst">' + skeleton('Drawing the sources map…') + '</div>' +
      '<h3 class="ab-sub-h">Live data pipes</h3>' +
      '<ul class="ab-live-grid" id="abLive">' + pipes + '</ul>' +
      '<p class="ab-small">Spot a wrong number? Tell me, and I\'ll fix it and credit you. Calculated figures are marked † on the Dashboard, with the maths shown.</p>') +
      section(4, 'abLibrary', 'The report library', '<div class="ab-lib" id="abLib">' + skeleton('Loading the report library…') + '</div>', '',
        'Every report the chat can read, grouped by agency, with a search');
  }
  function dashSources() {
    return section(7, 'abDashSources', "The Dashboard's sources", '<div class="ab-dsrc" id="abDashSrc"></div>', '', 'Every source behind the Dashboard figures');
  }
  // Unnumbered and always visible, after section 7: the build crew, then the credits.
  function closing() {
    var credits = CREDITS.map(function (c) {
      return '<li class="ab-credit">' + (c[1] ? ext(c[1], c[0], 'ab-credit-link') : esc(c[0])) + '</li>';
    }).join('');
    var crew = CREW.map(function (c) {
      return '<li class="ab-card ab-crew" data-ab-reveal><h3 class="ab-card-h">' + ext(c.url, c.name, 'ab-crew-link') + '</h3><p class="ab-crew-by">' + esc(c.by) + '</p><p>' + esc(c.text) + '</p></li>';
    }).join('');
    return section(null, 'abClosing', 'The build crew and credits',
      '<h3 class="ab-sub-h" id="abCrew">The build crew</h3>' +
      '<ul class="ab-crew-grid">' + crew + '</ul>' +
      '<h3 class="ab-sub-h" id="abCredits">Credits</h3>' +
      '<ul class="ab-credits">' + credits + '</ul>', 'ab-closing-block', 'The tools and people that built it');
  }

  var CAT_LABEL = {};
  RESOURCE_CATEGORIES.forEach(function (c) { CAT_LABEL[c[0]] = c[1]; });
  function brains() {
    var chips = RESOURCE_CATEGORIES.map(function (c, i) {
      var n = c[0] === 'all' ? RESOURCE_ENTRIES.length : RESOURCE_ENTRIES.filter(function (r) { return r.category === c[0]; }).length;
      return '<button type="button" class="ab-chip" data-filter="' + c[0] + '" aria-pressed="' + (i === 0) + '">' + esc(c[1]) + ' <span class="ab-chip-n">' + n + '</span></button>';
    }).join('');
    var cards = RESOURCE_ENTRIES.map(function (r) {
      var cat = esc(CAT_LABEL[r.category] || r.category);
      if (r.music) {
        return '<a class="project-card music-card ab-res ab-cat-' + r.category + '" data-cat="' + r.category + '" id="' + r.id + '" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer" data-ab-reveal data-ab-step="40">' +
          '<span class="proj-kind"><span class="play-icon" aria-hidden="true">&#9654;</span> ' + cat + '</span>' +
          '<strong>' + esc(r.name) + '</strong><small>' + esc(r.desc) + '</small>' +
          '<div class="waveform" aria-hidden="true">' + Array.apply(null, { length: 18 }).map(function (_, i) { return '<span style="height:' + (5 + ((i * 29) % 14)) + 'px"></span>'; }).join('') + '</div>' +
          '<span class="ext-link">' + esc(r.linkLabel || 'Open link') + '<span class="ext-indicator" aria-hidden="true">&#8599;</span></span>' +
          (r.collaborator ? '<div class="collaborator-credit">Comperi is a collaborator on International Matters, not a solo Saber project. Full credit where it\'s due.</div>' : '') +
          '</a>';
      }
      return '<a class="project-card ab-res ab-cat-' + r.category + '" data-cat="' + r.category + '" id="' + r.id + '" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer" data-ab-reveal data-ab-step="40">' +
        '<span class="proj-kind">' + cat + '</span><strong>' + esc(r.name) + '</strong>' +
        '<small>' + esc(r.desc) + (r.creator ? ' &middot; ' + esc(r.creator) : '') + '</small>' +
        '<span class="ext-link">Open<span class="ext-indicator" aria-hidden="true">&#8599;</span></span></a>';
    }).join('');
    return section(null, 'abBrains', 'Borrowed brains and other rabbit holes',
      '<p class="ab-sub">None of this came out of a digital vacuum. Here are the people, repos and tools that shaped it, or that are worth a look if humanitarian data, reproducible analysis and AI are your kind of rabbit hole.</p>' +
      '<p class="section-note">These are independent references and experiments, not endorsements by the UN. Repository and Space status may change.</p>' +
      '<div class="ab-chips" id="resourceFilters" role="group" aria-label="Filter by category">' + chips + '</div>' +
      '<p class="sr-only" id="abResCount" aria-live="polite"></p>' +
      '<div class="ab-masonry" id="resourceGrid">' + cards + '</div>', '', 'People, repositories and tools worth a look');
  }

  // Round 5: the shared end block (end-block.js) replaces "Want the longer version?".
  function signoff() {
    return window.SaberEndBlock ? window.SaberEndBlock.html('abEnd') : '';
  }


  // The end-of-page bubble. Saber's five options (round 3, step 10); in
  // round 4 he chose the first, with a second sentence: "Wow, you made it to
  // the end! That was a lot of scrolling." (end-face.js holds it, for About
  // and the Dashboard alike)
  //   "Wow, you made it to the end!"
  //   "Oh. You scrolled all the way down. Respect."
  //   "Hey, you found the bottom! Snacks not included."
  //   "Still here? I like you already."
  //   "The end! Thanks for reading all of it, footnotes included."
  var END_LINE = (window.SaberEnd && window.SaberEnd.LINE) || 'Wow, you made it to the end! That was a lot of scrolling.';
  function endFace(ids) {
    if (window.SaberEnd) return window.SaberEnd.html(ids);
    return '<div class="sb-endface" aria-hidden="true" id="' + ids.face + '"><img class="sb-endface-img" id="' + ids.img + '" src="/static/faces/gaze_px0p0_py0p0_256.webp" alt="" width="96" height="96" decoding="async">' +
      '<p class="sb-endbubble" id="' + ids.bubble + '">' + esc(END_LINE) + '</p></div>';
  }

  // ---------- render ----------
  var root = document.getElementById('aboutRoot');
  if (!root) return;
  // Round 8: two views under the shared header. The project first (#about), Saber's side second (#about-me).
  // The shared end marker stays last, after both views.
  root.innerHTML = viewTabs() +
    '<div class="ab-view" id="abViewProject" role="tabpanel" aria-labelledby="abTabProject" data-view="project">' +
    hero() + why() + how() + sourcesSec() + accuracy() + closing() + project() + crossLink('me', 'Next: About Me') + '</div>' +
    '<div class="ab-view" id="abViewMe" role="tabpanel" aria-labelledby="abTabMe" data-view="me" hidden>' +
    meIntro() + journey() + music() + brains() + signoff() + crossLink('project', 'Back to About the Project') + '</div>' +
    '<div class="ab-end" id="abEnd" aria-hidden="true"></div>';

  // ---------- the two views (round 8) ----------
  // Tabs with the arrow keys, Home and End; the address follows (#about or
  // #about-me), so a link, a reload and back/forward all land on the right view.
  var viewTabsEls = Array.prototype.slice.call(root.querySelectorAll('.ab-view-tab'));
  var current = 'project';
  function viewFromHash() { return /^#about-me$/i.test(location.hash || '') ? 'me' : 'project'; }
  function viewHash(v) { return v === 'me' ? '#about-me' : '#about'; }
  function setView(v, opts) {
    opts = opts || {};
    if (v !== 'me') v = 'project';
    var changed = v !== current;
    current = v;
    viewTabsEls.forEach(function (t) {
      var on = t.getAttribute('data-view') === v;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    var shown = null;
    Array.prototype.forEach.call(root.querySelectorAll('.ab-view'), function (p) {
      var on = p.getAttribute('data-view') === v;
      p.hidden = !on;
      if (on) shown = p;
    });
    if (opts.push && changed) {
      var aboutOn = document.getElementById('tab-about') && document.getElementById('tab-about').classList.contains('active');
      if (aboutOn && location.hash !== viewHash(v)) history.pushState({ tab: 'about', view: v }, '', viewHash(v));
    }
    // Entering: a fade with a --rise-sm rise over --motion-base on --ease-out; nothing leaves
    // on screen (the old view is simply hidden), so there is no overlap and no layout jump.
    if (changed && opts.animate && shown && typeof shown.animate === 'function' && !(typeof PREFERS_REDUCED_MOTION !== 'undefined' && PREFERS_REDUCED_MOTION)) {
      var cs = getComputedStyle(document.documentElement);
      var rise = parseFloat(cs.getPropertyValue('--rise-sm')) || 6, easeOut = cs.getPropertyValue('--ease-out').trim() || 'cubic-bezier(0.22, 1, 0.36, 1)';
      try { shown.animate([{ opacity: 0, transform: 'translateY(' + rise + 'px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: (typeof motionMs === 'function') ? motionMs('--motion-base', 520) : 520, easing: easeOut }); } catch (e) { /* shown as is */ }
    }
    if (changed) {
      // The hidden view measured nothing: the scroll scenes (the journey) measure again now.
      if (window.ScrollScenes && window.ScrollScenes.layout) { try { window.ScrollScenes.layout(); } catch (e) {} }
      document.dispatchEvent(new CustomEvent('about:view', { detail: { view: v } }));
      window.dispatchEvent(new Event('scroll'));
    }
  }
  function goView(v, focusTab) {
    setView(v, { push: true, animate: true });
    var tabs = root.querySelector('.ab-views');
    if (tabs && tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({ behavior: 'auto', block: 'start' });
    if (focusTab) { var t = root.querySelector('.ab-view-tab[data-view="' + v + '"]'); if (t) t.focus({ preventScroll: true }); }
  }
  viewTabsEls.forEach(function (t, i) {
    t.addEventListener('click', function () { goView(t.getAttribute('data-view')); });
    t.addEventListener('keydown', function (e) {
      var k = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') k = (i + 1) % viewTabsEls.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') k = (i + viewTabsEls.length - 1) % viewTabsEls.length;
      else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = viewTabsEls.length - 1;
      if (k == null) return;
      e.preventDefault();
      goView(viewTabsEls[k].getAttribute('data-view'), true);
    });
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-view-go]');
    if (b) goView(b.getAttribute('data-view-go'), true);
  });
  window.addEventListener('popstate', function () { if (/^#about/i.test(location.hash || '')) setView(viewFromHash(), { animate: true }); });
  window.addEventListener('hashchange', function () { if (/^#about/i.test(location.hash || '')) setView(viewFromHash()); });
  setView(viewFromHash());
  window.AboutView = { set: function (v) { setView(v, { push: true, animate: true }); }, current: function () { return current; }, hash: function () { return viewHash(current); } };

  // Buttons that scroll to a section (never touching the address, which
  // picks the tab).
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-goto]');
    if (!b) return;
    var t = document.getElementById(b.getAttribute('data-goto'));
    if (t) t.scrollIntoView({ behavior: (typeof PREFERS_REDUCED_MOTION !== 'undefined' && PREFERS_REDUCED_MOTION) ? 'auto' : 'smooth', block: 'start' });
  });

  // ---------- sections 6 and 7 open and close (round 5) ----------
  Array.prototype.forEach.call(root.querySelectorAll('.ab-exp-btn'), function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      var sec = btn.closest('.ab-exp'), body = document.getElementById(btn.getAttribute('aria-controls'));
      btn.setAttribute('aria-expanded', String(open));
      btn.querySelector('.ab-exp-icon').textContent = open ? '−' : '+';
      sec.classList.toggle('is-open', open);
      if (open) body.removeAttribute('inert'); else body.setAttribute('inert', '');
      document.dispatchEvent(new CustomEvent('about:expand', { detail: { id: sec.id, open: open } }));
    });
  });

  // ---------- 3 · lanes dim the other passes (they stay in place) ----------
  var passChips = root.querySelectorAll('#abJourneyChips .ab-chip');
  Array.prototype.forEach.call(passChips, function (b) {
    b.addEventListener('click', function () {
      var lane = b.getAttribute('data-lane');
      Array.prototype.forEach.call(passChips, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      Array.prototype.forEach.call(root.querySelectorAll('.ab-pass'), function (p) {
        var on = lane === 'all' || p.getAttribute('data-lane') === lane;
        p.classList.toggle('is-dim', !on);
      });
    });
  });


  // ---------- 6 · resource filter (chips show live counts) ----------
  var resChips = root.querySelectorAll('#resourceFilters .ab-chip');
  function filterResources(cat) {
    var shown = 0;
    Array.prototype.forEach.call(root.querySelectorAll('#resourceGrid .ab-res'), function (c) {
      var on = cat === 'all' || c.getAttribute('data-cat') === cat;
      c.hidden = !on; if (on) shown++;
    });
    Array.prototype.forEach.call(resChips, function (x) {
      var on = x.getAttribute('data-filter') === cat;
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var c = document.getElementById('abResCount'); if (c) c.textContent = shown + ' shown';
  }
  Array.prototype.forEach.call(resChips, function (b) {
    b.addEventListener('click', function () { filterResources(b.getAttribute('data-filter')); });
  });

  // ---------- 5 · the receipts, from the data ----------
  var AGENCY_ORDER = ['UNHCR', 'UNOPS', 'UNICEF', 'WHO', 'UNEP', 'UNFPA', 'WFP', 'OCHA', 'UN'];
  var AGENCY_NAME = { UN: 'United Nations' };
  function agencyOf(org) { return String(org || '').trim().toUpperCase(); }
  function yearOf(d) {
    var y = String(d.reporting_year || '');
    if (/^\d{4}$/.test(y)) return y;
    var m = /^(\d{4})/.exec(String(d.published || ''));
    return m ? m[1] : '';
  }
  var data = { docs: null, dash: Array.isArray(window.DASHBOARD_SOURCES) ? window.DASHBOARD_SOURCES : null };
  window.ABOUT_RECEIPTS = data; // read by the tests and by about-motion.js

  function setStat(key, value) {
    var li = root.querySelector('.ab-stat[data-stat="' + key + '"]');
    if (!li) return;
    if (value == null || !isFinite(value)) { li.hidden = true; return; } // missing data: no counter
    var odo = li.querySelector('.ab-odo');
    odo.setAttribute('aria-label', String(value));
    odo.setAttribute('data-value', String(value));
    odo.textContent = String(value);
    li.hidden = false;
  }

  function counts() {
    var c = {};
    if (data.docs) {
      var ag = {};
      data.docs.forEach(function (d) { var a = agencyOf(d.org); if (a) ag[a] = 1; });
      c.reports = data.docs.length;
      c.agencies = Object.keys(ag).length;
      c.cached = data.docs.filter(function (d) { return d.cached; }).length;
    }
    if (data.dash) c.dashboard = data.dash.length;
    c.pipes = LIVE_PIPES.length;
    return c;
  }
  window.aboutCounts = counts;

  function renderStats() {
    var c = counts();
    ['reports', 'agencies', 'cached', 'dashboard', 'pipes'].forEach(function (k) { setStat(k, c[k]); });
    var wait = document.getElementById('abStatsWait'); if (wait) wait.hidden = true;
    var meta = root.querySelector('[data-ab-count="reports"]');
    if (meta) { if (c.reports) { meta.textContent = c.reports + ' reports'; meta.hidden = false; } else meta.hidden = true; }
    document.dispatchEvent(new CustomEvent('about:stats'));
  }

  // 5b · the constellation: one node per agency, sized by how many sources
  // it gives this site, placed around "This site" in order of size.
  function renderConstellation() {
    var host = document.getElementById('abConst');
    if (!host) return;
    var groups = {};
    function g(name) { return groups[name] || (groups[name] = { name: name, reports: 0, cached: 0, dash: 0 }); }
    (data.docs || []).forEach(function (d) { var a = agencyOf(d.org); if (!a) return; var x = g(a); x.reports++; if (d.cached) x.cached++; });
    (data.dash || []).forEach(function (s) { g(s.group).dash++; });
    var list = Object.keys(groups).map(function (k) { var x = groups[k]; x.total = x.reports + x.dash; return x; })
      .filter(function (x) { return x.total > 0; })
      .sort(function (a, b) { return b.total - a.total || (AGENCY_ORDER.indexOf(a.name) + 99) % 99 - (AGENCY_ORDER.indexOf(b.name) + 99) % 99 || a.name.localeCompare(b.name); });
    if (!list.length) { host.hidden = true; return; }
    var max = list[0].total, W = 640, H = 440, cx = W / 2, cy = H / 2;
    function label(x) { return AGENCY_NAME[x.name] || x.name; }
    function words(x) {
      var parts = [];
      if (x.reports) parts.push(x.reports + ' report' + (x.reports === 1 ? '' : 's') + ' in the library' + (x.cached ? ' (' + x.cached + ' read in full)' : ''));
      if (x.dash) parts.push(x.dash + ' Dashboard source' + (x.dash === 1 ? '' : 's'));
      return parts.join(', ');
    }
    var nodes = list.map(function (x, i) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / list.length;
      var r = 9 + 25 * Math.sqrt(x.total / max);
      var rx = 225, ry = 160;
      return { x: x, px: cx + rx * Math.cos(a), py: cy + ry * Math.sin(a), r: r };
    });
    var svg = '<svg class="ab-const-svg" viewBox="0 0 ' + W + ' ' + H + '" role="list" aria-label="Sources by agency">' +
      nodes.map(function (n) { return '<line class="ab-const-link" x1="' + cx + '" y1="' + cy + '" x2="' + n.px.toFixed(1) + '" y2="' + n.py.toFixed(1) + '" aria-hidden="true"/>'; }).join('') +
      '<g class="ab-const-core" aria-hidden="true"><circle cx="' + cx + '" cy="' + cy + '" r="34"/><text x="' + cx + '" y="' + (cy + 4) + '">This site</text></g>' +
      nodes.map(function (n, i) {
        var below = n.py >= cy;
        return '<g class="ab-const-node" role="listitem" tabindex="0" data-i="' + i + '" aria-label="' + esc(label(n.x) + ': ' + words(n.x)) + '">' +
          '<circle cx="' + n.px.toFixed(1) + '" cy="' + n.py.toFixed(1) + '" r="' + n.r.toFixed(1) + '"/>' +
          '<text x="' + n.px.toFixed(1) + '" y="' + (n.py + (below ? n.r + 15 : -n.r - 7)).toFixed(1) + '">' + esc(label(n.x)) + '</text></g>';
      }).join('') + '</svg>';
    var chips = '<ul class="ab-const-chips" role="list">' + list.map(function (x) {
      return '<li class="ab-const-chip"><strong>' + esc(label(x)) + '</strong> <span>' + esc(words(x)) + '</span></li>';
    }).join('') + '</ul>';
    host.innerHTML = '<div class="ab-const-stage">' + svg +
      '<aside class="ab-const-panel" id="abConstPanel" aria-live="polite"><p class="ab-const-hint">Hover or focus an agency to see what it gives this site.</p></aside></div>' + chips;
    var panel = document.getElementById('abConstPanel');
    function show(i) {
      var x = nodes[i].x;
      Array.prototype.forEach.call(host.querySelectorAll('.ab-const-node'), function (el) { el.classList.toggle('is-on', +el.getAttribute('data-i') === i); });
      var titles = (data.dash || []).filter(function (s) { return s.group === x.name; }).slice(0, 3)
        .map(function (s) { return '<li>' + esc(s.title) + '</li>'; }).join('');
      panel.innerHTML = '<p class="ab-const-name">' + esc(label(x)) + '</p><p>' + esc(words(x)) + '.</p>' +
        (titles ? '<p class="ab-const-k">On the Dashboard</p><ul>' + titles + '</ul>' : '');
    }
    Array.prototype.forEach.call(host.querySelectorAll('.ab-const-node'), function (el) {
      var i = +el.getAttribute('data-i');
      el.addEventListener('mouseenter', function () { show(i); });
      el.addEventListener('focus', function () { show(i); });
    });
  }

  // 5d · the report library (round 3, step 11): boxes grouped by agency,
  // newest first, each with its date, type, a status chip and an Open link;
  // a search field and agency and year chips.
  function renderLibrary() {
    var host = document.getElementById('abLib');
    if (!host) return;
    if (!data.docs || !data.docs.length) { host.innerHTML = '<p class="ab-small">The report library is unavailable right now.</p>'; return; }
    var docs = data.docs.map(function (d) { return { d: d, a: agencyOf(d.org), y: yearOf(d) }; });
    docs.sort(function (p, q) { return (q.y || '0').localeCompare(p.y || '0') || String(q.d.published || '').localeCompare(String(p.d.published || '')) || p.d.title.localeCompare(q.d.title); });
    var agencies = [], years = [];
    docs.forEach(function (x) { if (x.a && agencies.indexOf(x.a) < 0) agencies.push(x.a); if (x.y && years.indexOf(x.y) < 0) years.push(x.y); });
    agencies.sort(function (a, b) { return ((AGENCY_ORDER.indexOf(a) + 99) % 99) - ((AGENCY_ORDER.indexOf(b) + 99) % 99) || a.localeCompare(b); });
    years.sort().reverse();
    function chipRow(kind, vals, label) {
      return '<div class="ab-chips" role="group" aria-label="' + label + '"><button type="button" class="ab-chip" data-' + kind + '="" aria-pressed="true">All</button>' +
        vals.map(function (v) { return '<button type="button" class="ab-chip" data-' + kind + '="' + esc(v) + '" aria-pressed="false">' + esc(v) + '</button>'; }).join('') + '</div>';
    }
    var groups = agencies.map(function (ag) {
      var items = docs.filter(function (x) { return x.a === ag; }).map(function (x) {
        var d = x.d;
        return '<li class="ab-libbox" data-agency="' + esc(x.a) + '" data-year="' + esc(x.y) + '" data-text="' + esc((x.a + ' ' + d.title + ' ' + (d.publication_type || '')).toLowerCase()) + '">' +
          '<span class="ab-libbox-top"><span class="ab-libbox-date">' + esc(d.published || x.y || 'Date not stated') + '</span>' +
          (d.cached ? '<span class="ab-status ab-status-full">📄 read in full</span>' : '<span class="ab-status">link only</span>') + '</span>' +
          '<span class="ab-libbox-title">' + esc(d.title) + '</span>' +
          '<span class="ab-libbox-foot"><span class="ab-libbox-type">' + esc(d.publication_type || '') + '</span>' + ext(d.url, 'Open') + '</span></li>';
      }).join('');
      return '<section class="ab-libgroup" data-agency="' + esc(ag) + '"><h4 class="ab-libgroup-h">' + esc(AGENCY_NAME[ag] || ag) + ' <span class="ab-chip-n"></span></h4><ul class="ab-libgrid">' + items + '</ul></section>';
    }).join('');
    host.innerHTML = '<label class="ab-search"><span class="sr-only">Search the report library</span><input type="search" id="abLibSearch" placeholder="Search reports…"></label>' +
      chipRow('agency', agencies, 'Filter reports by agency') + chipRow('year', years, 'Filter reports by year') +
      '<p class="ab-count" id="abLibCount" aria-live="polite"></p>' + groups;
    var f = { agency: '', year: '', q: '' };
    function apply() {
      var shown = 0, all = host.querySelectorAll('.ab-libbox');
      Array.prototype.forEach.call(host.querySelectorAll('.ab-libgroup'), function (g) {
        var n = 0;
        Array.prototype.forEach.call(g.querySelectorAll('.ab-libbox'), function (li) {
          var ok = (!f.agency || li.getAttribute('data-agency') === f.agency) && (!f.year || li.getAttribute('data-year') === f.year) &&
            (!f.q || li.getAttribute('data-text').indexOf(f.q) >= 0);
          li.hidden = !ok; if (ok) n++;
        });
        g.hidden = n === 0;
        g.querySelector('.ab-chip-n').textContent = n;
        shown += n;
      });
      document.getElementById('abLibCount').textContent = shown + ' of ' + all.length + ' reports';
    }
    ['agency', 'year'].forEach(function (kind) {
      var chips = host.querySelectorAll('button[data-' + kind + ']');
      Array.prototype.forEach.call(chips, function (b) {
        b.addEventListener('click', function () {
          f[kind] = b.getAttribute('data-' + kind);
          Array.prototype.forEach.call(chips, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
          apply();
        });
      });
    });
    document.getElementById('abLibSearch').addEventListener('input', function (e) { f.q = (e.target.value || '').trim().toLowerCase(); apply(); });
    apply();
  }

  // 5e · the Dashboard's sources, from the same list the Dashboard renders.
  function renderDashSources() {
    var host = document.getElementById('abDashSrc');
    if (!host) return;
    if (!data.dash || !data.dash.length) { host.previousElementSibling.hidden = true; host.hidden = true; return; }
    var groups = [], by = {};
    data.dash.forEach(function (s) { if (!by[s.group]) { by[s.group] = []; groups.push(s.group); } by[s.group].push(s); });
    host.innerHTML = groups.map(function (gname) {
      return '<section class="ab-dsrc-group"><h4 class="ab-dsrc-h">' + esc(AGENCY_NAME[gname] || gname) + ' <span class="ab-chip-n">' + by[gname].length + '</span></h4><ul>' +
        by[gname].map(function (s) {
          return '<li class="ab-dsrc-item" data-src-id="' + esc(s.id) + '"><span class="ab-dsrc-org">' + esc(s.org) + '</span> ' + ext(s.url, s.title) +
            '<span class="ab-dsrc-date">' + esc(s.date) + ' · ' + esc(s.type) + '</span></li>';
        }).join('') + '</ul></section>';
    }).join('');
  }

  // 5c · live status, from the connectors' own state. Offline says so.
  function setPipe(key, ok, text) {
    var li = root.querySelector('.ab-live[data-pipe="' + key + '"] .ab-live-status');
    if (!li) return;
    li.setAttribute('data-state', ok ? 'ok' : 'off');
    li.querySelector('.ab-live-text').textContent = text;
  }
  function loadLive() {
    if (typeof fetch !== 'function') return;
    fetch('/api/dashboard-stats').then(function (r) { return r.json(); }).then(function (d) {
      setPipe('unhcr', d && d.unhcr && d.unhcr.status === 'ok', d && d.unhcr && d.unhcr.status === 'ok' ? 'Connected' : 'Offline right now');
      setPipe('unops', d && d.unops && d.unops.status === 'ok', d && d.unops && d.unops.status === 'ok' ? 'Connected' : 'Offline right now');
    }).catch(function () { setPipe('unhcr', false, 'Offline right now'); setPipe('unops', false, 'Offline right now'); });
    fetch('/api/datacommons').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.available) { setPipe('dc', false, 'Offline right now'); return; }
      var when = d.fetched_at ? String(d.fetched_at).slice(0, 10) : '';
      setPipe('dc', true, 'Connected' + (when ? ' · values fetched ' + when : ''));
      var seen = {}, facets = [];
      (d.indicators || []).forEach(function (ind) {
        (ind.values || []).forEach(function (v) {
          var k = (v.import_name || '') + '|' + (v.provenance_url || '');
          if ((v.import_name || v.provenance_url) && !seen[k]) { seen[k] = 1; facets.push(v); }
        });
      });
      var card = root.querySelector('.ab-facets');
      if (!card || !facets.length) return;
      card.querySelector('.ab-facet-list').innerHTML = facets.map(function (v) {
        return '<li><span class="ab-mono">' + esc(v.import_name || 'unnamed import') + '</span>' + (v.provenance_url ? ' ' + ext(v.provenance_url, 'provenance') : '') + '</li>';
      }).join('');
      card.hidden = false;
    }).catch(function () { setPipe('dc', false, 'Offline right now'); });
  }

  function loadReceipts() {
    // Round 7: About shows only the counts (sections 3 and 4); the library itself is the Sources tab.
    var done = function () { renderStats(); renderSourceCounts(); };
    if (typeof fetch !== 'function') { done(); return; }
    fetch('/api/sources').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      data.docs = (d && Array.isArray(d.documents)) ? d.documents : null;
    }).catch(function () { data.docs = null; }).then(done);
  }
  // Fills the counts in sections 3 and 4 from the catalogue; without it the plain words stay.
  function renderSourceCounts() {
    if (!data.docs || !data.docs.length) return;
    var by = {};
    data.docs.forEach(function (d) { var a = agencyOf(d.org); if (a) by[a] = (by[a] || 0) + 1; });
    var cached = data.docs.filter(function (d) { return d.cached; }).length;
    function set(key, text) { Array.prototype.forEach.call(root.querySelectorAll('[data-ab-count="' + key + '"]'), function (el) { el.textContent = text; }); }
    set('lib', data.docs.length + ' reports, ' + cached + ' of them stored here in full, the rest read from the agency\u2019s site when needed');
    set('cached', cached + ' of the ' + data.docs.length + ' reports in the library');
    if (data.docs.length > cached) set('request', (data.docs.length - cached) + ' catalogued documents');
    var all = Object.keys(by).sort(function (a, b) { return by[b] - by[a] || a.localeCompare(b); });
    if (all.length) set('agencies', all.map(function (k) { return k + ' (' + by[k] + ')'; }).join(', '));
  }
  loadReceipts();
})();
