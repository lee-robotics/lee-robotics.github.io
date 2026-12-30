// profile.js — PI profile page, rendered from profile/profile.json.

const PROFILE_URL = 'profile/profile.json';

/** Whole sections listed in the top-level "hide" array are not rendered. */
function sectionHidden(profile, key) {
  return Array.isArray(profile.hide) && profile.hide.includes(key);
}

/** Entries with "hidden": true stay in the data but are not rendered. */
function visible(list) {
  return (Array.isArray(list) ? list : []).filter((item) => item && item.hidden !== true);
}

function headWithMeta(title, metaNode) {
  const head = el('div', 'section-head');
  head.appendChild(el('h2', '', title));
  if (metaNode) head.appendChild(metaNode);
  return head;
}

function externalLink(label, href, className = '') {
  const link = el('a', className, label);
  link.href = href;
  // Off-site links and PDFs open in a new tab.
  if (/^https?:/i.test(href) || /\.pdf($|[?#])/i.test(href)) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

// ---- Header -----------------------------------------------------------------

function renderHead(profile) {
  const host = document.getElementById('profileHead');
  if (!host) return;
  host.innerHTML = ''; // replaces the static fallback markup kept for crawlers
  document.title = `${profile.name} · Neuromeka AI Lab`;

  const photo = el('div', 'profile-photo');
  if (profile.photo) {
    const img = document.createElement('img');
    img.src = profile.photo;
    img.alt = profile.name;
    photo.appendChild(img);
  }
  host.appendChild(photo);

  const body = el('div', 'profile-body');
  const identity = el('div', 'profile-identity');
  identity.appendChild(el('h1', 'page-title', profile.name));
  if (profile.role) identity.appendChild(el('div', 'profile-role', profile.role));
  if (profile.status) identity.appendChild(el('div', 'profile-status', profile.status));
  body.appendChild(identity);
  if (profile.bio) body.appendChild(el('p', 'profile-bio', profile.bio));
  if (Array.isArray(profile.links) && profile.links.length) {
    const links = el('div', 'profile-links');
    profile.links.filter((item) => item.cvOnly !== true)
      .forEach((item) => links.appendChild(externalLink(item.label, item.href)));
    body.appendChild(links);
  }
  host.appendChild(body);
}

// ---- Research mosaic --------------------------------------------------------

function renderMosaic(profile) {
  const host = document.getElementById('profileMosaic');
  if (!host) return;
  const mosaic = profile.mosaic || {};
  const tiles = sectionHidden(profile, 'mosaic') ? [] : visible(mosaic.tiles);
  if (!tiles.length) { host.hidden = true; return; }

  // mosaic.columns columns of rows mosaic.rowHeight px high; each tile spans
  // its own cols × rows.
  const rowHeight = Number(mosaic.rowHeight) || 150;
  host.style.setProperty('--mosaic-cols', String(Number(mosaic.columns) || 4));
  host.style.setProperty('--mosaic-row', `${rowHeight}px`);
  // Row height as a fraction of the 912px desktop content width, so narrow
  // screens can scale the same layout down instead of restacking it.
  host.style.setProperty('--mosaic-row-frac', String(rowHeight / 912));

  // A tile links to its paper: an explicit href, else the link of the
  // publication with the same title.
  const linkFor = (tile) => tile.href
    || (visible(profile.publications).find((pub) => pub.title === tile.caption) || {}).link
    || '';

  tiles.forEach((tile, i) => {
    const cols = Number(tile.cols) || 1;
    const href = linkFor(tile);
    const cell = el(href ? 'a' : 'div', 'mosaic-tile');
    if (href) {
      cell.href = href;
      if (/^https?:/i.test(href)) {
        cell.target = '_blank';
        cell.rel = 'noopener noreferrer';
      }
      cell.setAttribute('aria-label', tile.caption || 'Paper');
    }
    cell.style.setProperty('--tile-cols', String(cols));
    cell.style.setProperty('--tile-rows', String(Number(tile.rows) || 1));
    cell.dataset.cols = String(cols); // one-column tiles get a smaller caption

    const media = createMediaElement({ src: tile.src, poster: tile.poster, alt: tile.caption || '' });
    if (media) {
      // Per-tile framing: fit "contain" letterboxes instead of cropping;
      // position e.g. "top" or "50% 30%" chooses which part survives a crop.
      if (tile.fit) media.style.objectFit = tile.fit;
      if (tile.position) media.style.objectPosition = tile.position;
      cell.appendChild(media);
    } else {
      cell.appendChild(el('span', 'mosaic-placeholder', `Research image ${i + 1}`));
    }
    if (tile.caption) {
      const caption = el('div', 'mosaic-caption');
      caption.appendChild(el('div', 'mosaic-caption-title', tile.caption));
      cell.appendChild(caption);
    }
    host.appendChild(cell);
  });
  observeVideos(host);
}

// ---- Two columns of short lists ----------------------------------------------
// Left: experience, funding, service. Right: education, awards. The columns
// run independently, so a short list leaves no gap beside a long one.

function dateRow(when, primary, secondary, note = '') {
  const row = el('div', 'dated-row');
  row.appendChild(el('div', 'dated-row-when', when));
  const body = el('div');
  body.appendChild(el('div', 'dated-row-primary', primary));
  if (secondary) body.appendChild(el('div', 'dated-row-secondary', secondary));
  if (note) body.appendChild(el('div', 'dated-row-secondary', note));
  row.appendChild(body);
  return row;
}

/** Fill a section with its heading and rows; without rows the section is hidden. */
function fillSection(hostId, title, rows) {
  const host = document.getElementById(hostId);
  if (!host) return;
  if (!rows.length) { host.hidden = true; return; }
  host.appendChild(headWithMeta(title));
  rows.forEach((row) => host.appendChild(row));
}

function renderCareer(profile) {
  const hidden = sectionHidden(profile, 'career');
  fillSection('profileExperience', 'Experience',
    hidden ? [] : visible(profile.experience).map((w) => dateRow(w.when, w.org, w.role)));
  fillSection('profileEducation', 'Education',
    hidden ? [] : visible(profile.education).map((e) => dateRow(e.when, e.org, e.degree, e.note)));
}

// ---- Service & teaching ------------------------------------------------------

function renderService(profile) {
  const items = sectionHidden(profile, 'service') ? [] : visible(profile.service);
  fillSection('profileService', 'Service & teaching',
    items.map((s) => dateRow(s.when || '', s.title, s.org)));
}

// ---- Funding and awards -------------------------------------------------------

function renderFunding(profile) {
  const grants = sectionHidden(profile, 'funding') ? [] : visible(profile.funding);
  fillSection('profileFunding', 'Funding', grants.map((g) => {
    const row = el('div', 'funding-row');
    row.appendChild(el('div', 'dated-row-when', g.when || ''));
    const body = el('div', 'funding-body');
    body.appendChild(g.link ? externalLink(g.title, g.link, 'funding-title') : el('div', 'funding-title', g.title));
    if (g.program) body.appendChild(el('div', 'funding-program', g.program));
    if (g.role) body.appendChild(el('div', 'funding-role', g.role));
    // The budget is a plain line in the accent colour, so it wraps on narrow screens.
    if (g.amount) body.appendChild(el('div', 'funding-amount', g.amount));
    if (g.partners) body.appendChild(el('div', 'funding-meta', `Partners: ${g.partners}`));
    const press = visible(g.press).filter((item) => item.label && item.href);
    if (press.length) {
      const line = el('div', 'funding-meta funding-press', 'Press:');
      press.forEach((item) => line.appendChild(externalLink(item.label, item.href)));
      body.appendChild(line);
    }
    row.appendChild(body);
    return row;
  }));
}

function renderAwards(profile) {
  const awards = sectionHidden(profile, 'awards') ? [] : visible(profile.awards);
  fillSection('profileAwards', 'Awards', awards.map((h) => {
    const row = dateRow(String(h.year), h.title, h.by);
    // After the awarding body: "link" is the official award page or list,
    // "article" a news article about it.
    const by = row.querySelector('.dated-row-secondary');
    if (by && h.link) by.append(' · ', externalLink('Link', h.link));
    if (by && h.article) by.append(' · ', externalLink('Article', h.article));
    return row;
  }));
}

function renderStudents(profile) {
  const host = document.getElementById('profileStudents');
  if (!host) return;
  const students = sectionHidden(profile, 'students') ? [] : visible(profile.students);
  if (!students.length) { host.hidden = true; return; }
  host.appendChild(headWithMeta('Former students & mentees'));
  students.forEach((s) => {
    const row = el('div', 'student-row');
    row.appendChild(s.link ? externalLink(s.name, s.link, 'student-name') : el('div', 'student-name', s.name));
    if (s.note) row.appendChild(el('div', 'student-note', s.note));
    host.appendChild(row);
  });
}

// ---- Publications -----------------------------------------------------------

/** Author list with the profile owner's name set in <strong>. */
function buildAuthors(authors, ownName) {
  const node = el('div', 'pub-authors');
  if (!ownName || !authors.includes(ownName)) {
    node.textContent = authors;
    return node;
  }
  authors.split(ownName).forEach((part, index) => {
    if (index) node.appendChild(el('strong', '', ownName));
    if (part) node.append(part);
  });
  return node;
}

/** What a paper link is called, from where it points. */
function paperLinkLabel(href) {
  if (/arxiv\.org/i.test(href)) return 'arXiv';
  if (/biorxiv\.org/i.test(href)) return 'bioRxiv';
  if (/\.github\.io/i.test(href)) return 'Project page →';
  return 'Paper';
}

/** One publication row: year, title, authors, then venue, award and links. */
function pubRow(pub, profile) {
  const row = el('div', 'pub-row');
  row.appendChild(el('div', 'pub-year', String(pub.year)));
  const body = el('div', 'pub-body');
  body.appendChild(el('div', 'pub-title', pub.title));
  if (pub.authors) body.appendChild(buildAuthors(pub.authors, profile.name));
  const meta = el('div', 'pub-meta');
  if (pub.venue) meta.appendChild(el('span', 'pub-venue', pub.venue));
  // Several distinctions are separated by " · ", e.g. "Best Paper Award · Cover article".
  if (pub.award) pub.award.split(' · ').forEach((a) => meta.appendChild(el('span', 'badge', a)));
  // The project page (in-site projects/<name>/, or the paper's own site) comes before the paper link.
  if (pub.project) meta.appendChild(externalLink('Project page →', pub.project));
  if (pub.link) meta.appendChild(externalLink(paperLinkLabel(pub.link), pub.link));
  body.appendChild(meta);
  row.appendChild(body);
  return row;
}

function renderPublications(profile) {
  const host = document.getElementById('profilePubs');
  if (!host) return;
  if (sectionHidden(profile, 'publications')) { host.hidden = true; return; }
  const scholar = profile.scholarUrl
    ? externalLink('Full list on Google Scholar →', profile.scholarUrl, 'section-head-link')
    : null;
  host.appendChild(headWithMeta('Selected publications', scholar));
  visible(profile.publications).forEach((pub) => host.appendChild(pubRow(pub, profile)));
}

// ---- Student & mentored papers ----------------------------------------------

/**
 * A mentored entry that gives only a title takes its other fields (year,
 * authors, venue, award, link, project page) from the publication with the
 * same title, so a paper listed in both places is written once.
 */
function mentoredPaper(entry, profile) {
  const pubs = Array.isArray(profile.publications) ? profile.publications : [];
  const { hidden, ...base } = pubs.find((pub) => pub && pub.title === entry.title) || {};
  return { ...base, ...entry };
}

function renderMentored(profile) {
  const host = document.getElementById('profileMentored');
  if (!host) return;
  const papers = sectionHidden(profile, 'mentored')
    ? []
    : visible(profile.mentored).map((entry) => mentoredPaper(entry, profile));
  if (!papers.length) { host.hidden = true; return; }

  // Closed by default: only the heading shows until the toggle opens the list.
  const head = el('div', 'section-head');
  head.appendChild(el('h2', '', 'Student & mentored papers'));
  const toggle = el('button', 'section-head-link section-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls', 'profileMentoredList');
  head.appendChild(toggle);
  host.appendChild(head);

  const list = el('div');
  list.id = 'profileMentoredList';
  papers.forEach((pub) => list.appendChild(pubRow(pub, profile)));
  host.appendChild(list);

  const sync = (expanded) => {
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? 'Hide list' : `Show list (${papers.length}) →`;
    list.hidden = !expanded;
  };
  toggle.addEventListener('click', () => sync(toggle.getAttribute('aria-expanded') !== 'true'));
  sync(false);
}

// ---- Talks ------------------------------------------------------------------

function renderTalks(profile) {
  const host = document.getElementById('profileTalks');
  if (!host) return;
  const talks = sectionHidden(profile, 'talks') ? [] : visible(profile.talks);
  if (!talks.length) { host.hidden = true; return; }

  // Closed by default, like the student papers: only the heading shows until
  // the toggle opens the full list.
  const head = el('div', 'section-head');
  head.appendChild(el('h2', '', 'Talks'));
  const toggle = el('button', 'section-head-link section-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls', 'profileTalksList');
  head.appendChild(toggle);
  host.appendChild(head);

  const list = el('div');
  list.id = 'profileTalksList';
  host.appendChild(list);

  const sync = (expanded) => {
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? 'Hide list' : `Show list (${talks.length}) →`;
    list.hidden = !expanded;
  };
  toggle.addEventListener('click', () => sync(toggle.getAttribute('aria-expanded') !== 'true'));
  sync(false);

  talks.forEach((t) => {
    const row = el('div', 'talk-row');
    row.appendChild(el('div', 'talk-date', t.date));
    const title = el('div', 'talk-title');
    title.appendChild(el('span', 'talk-title-text', t.title));
    if (t.link) title.appendChild(externalLink('Video', t.link));
    row.appendChild(title);
    const venue = el('div', 'talk-venue', t.venue || '');
    if (t.country) venue.appendChild(el('span', 'talk-country', t.country));
    row.appendChild(venue);
    list.appendChild(row);
  });
}

// ---- Boot -------------------------------------------------------------------

fetchJson(PROFILE_URL)
  .then((profile) => {
    renderHead(profile);
    renderMosaic(profile);
    renderCareer(profile);
    renderFunding(profile);
    renderAwards(profile);
    renderService(profile);
    renderPublications(profile);
    renderMentored(profile);
    renderStudents(profile);
    renderTalks(profile);
  })
  .catch(() => {
    const host = document.getElementById('profileHead');
    if (host) host.appendChild(el('p', 'list-empty', 'Could not load profile/profile.json.'));
  });
