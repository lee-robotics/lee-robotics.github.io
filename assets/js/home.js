// home.js — home page: hero image bento + about copy, PI button, and the research list.
// The team blocks further down the page are rendered by team.js.

const DEFAULT_HERO_COPY_URL = 'content/hero.md';
const DEFAULT_HERO_IMAGE = 'media/hero/eir_gemini.jpg';

// ---- Hero copy and about text ----------------------------------------------

function renderHeroCopy(url) {
  return fetchText(url)
    .then((markdown) => {
      const { meta } = parseFrontMatter(markdown);
      const kicker = document.getElementById('heroKicker');
      const title = document.getElementById('heroTitle');
      if (kicker) kicker.textContent = meta.kicker || '';
      if (title) {
        title.textContent = meta.title || '';
        keepOnOneLine(title);
      }
    })
    .catch(() => {});
}

/**
 * Keep the headline on one line where the CSS sets it not to wrap: when the column
 * is narrower than the text the font size is scaled down to fit.
 */
function keepOnOneLine(el) {
  const fit = () => {
    el.style.fontSize = '';
    const overflow = el.scrollWidth / el.clientWidth;
    if (overflow > 1) {
      const size = parseFloat(getComputedStyle(el).fontSize) / overflow;
      el.style.fontSize = `${Math.floor(size * 10) / 10}px`;
    }
  };
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  new ResizeObserver(fit).observe(el.parentElement);
}

function renderAbout(url) {
  const target = document.getElementById('aboutContent');
  if (!url || !target) return Promise.resolve();
  return fetchText(url)
    .then((markdown) => { target.innerHTML = marked.parse(markdown); })
    .catch(() => {});
}

// ---- Hero image bento -------------------------------------------------------

/** Accepts {heroImages: [{src, alt}]} or the older single heroImage / heroImageAlt pair. */
function resolveHeroImages(config) {
  if (Array.isArray(config.heroImages) && config.heroImages.length) {
    return config.heroImages.filter((item) => item && item.src);
  }
  return [{ src: config.heroImage || DEFAULT_HERO_IMAGE, alt: config.heroImageAlt || '' }];
}

/** The first image is the wide tile; each further one is a square tile beside it. */
function renderHeroBento(images) {
  const host = document.getElementById('heroBento');
  if (!host) return;
  host.innerHTML = '';
  images.forEach((item, i) => {
    const img = document.createElement('img');
    // Narrow screens hide all but the first image; lazy keeps those from loading there.
    if (i > 0) img.loading = 'lazy';
    img.src = item.src;
    img.alt = item.alt || '';
    host.appendChild(img);
  });
}

// ---- PI button --------------------------------------------------------------

function renderPiCard(card) {
  const host = document.getElementById('piCard');
  if (!host || !card) return;
  host.innerHTML = '';
  host.href = card.href || 'profile.html';

  if (card.photo) {
    // Decorative: the label and link text beside it say what the button is.
    const img = el('img', 'pi-card-photo');
    img.src = card.photo;
    img.alt = '';
    host.appendChild(img);
  }
  // The optional role ("PI") is a small label; the optional name follows it on the same line.
  const identity = el('span', 'pi-card-id');
  if (card.role) identity.appendChild(el('span', 'pi-card-role', card.role));
  if (card.name) identity.appendChild(el('span', 'pi-card-name', card.name));
  if (identity.childNodes.length) host.appendChild(identity);
  host.appendChild(el('span', 'pi-card-cta', card.cta || 'PI profile →'));
  host.hidden = false;
}

// ---- Research list ----------------------------------------------------------

const postList = document.getElementById('postList');

/** The card's citation: without its "Park et al.", and without the paper title when that repeats the post's. */
function cardCitation({ publication, title }) {
  const citation = publication.replace(/^[^,]+ et al\.,\s*/, '');
  return citation.startsWith(`${title}, `) ? citation.slice(title.length + 2) : citation;
}

function buildPostRow(post) {
  const row = el('a', 'post-row');
  // A post with a standalone project page (ProjectUrl: projects/<name>/) links there.
  row.href = post.projectUrl || postUrl(post.link);

  const thumbnail = createThumbnail(post);
  if (thumbnail) {
    const media = el('div', 'post-row-media');
    media.appendChild(thumbnail);
    row.appendChild(media);
  }

  const body = el('div', 'post-row-body');
  if (post.date) body.appendChild(el('div', 'post-row-meta', formatPostDate(post.date)));
  body.appendChild(el('h3', '', post.title));
  if (post.description) body.appendChild(el('p', 'post-row-desc', post.description));
  if (post.publication) body.appendChild(el('div', 'post-row-publication', cardCitation(post)));
  row.appendChild(body);
  return row;
}

function renderPosts(posts) {
  if (!postList) return;
  postList.innerHTML = '';
  posts.forEach((post) => postList.appendChild(buildPostRow(post)));
  observeVideos(postList);
}

// ---- Section links ----------------------------------------------------------

// The "← Research" links point to index.html#research. Arriving from another
// page, the browser jumps to the section before the hero and the research list
// above it have rendered, so the jump is repeated once they have (and once the
// images are in), unless the visitor has started scrolling in the meantime.
let visitorScrolled = false;
['wheel', 'touchstart', 'keydown'].forEach((type) => {
  window.addEventListener(type, () => { visitorScrolled = true; }, { once: true, passive: true });
});

function scrollToHash() {
  if (visitorScrolled || window.location.hash.length < 2) return;
  const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  if (target) target.scrollIntoView();
}

window.addEventListener('load', scrollToHash);

// ---- Boot -------------------------------------------------------------------

loadHomeConfig()
  .then((config) => {
    const heroCopyUrl = typeof config.heroCopyUrl === 'string' && config.heroCopyUrl.trim()
      ? config.heroCopyUrl.trim()
      : DEFAULT_HERO_COPY_URL;
    renderHeroCopy(heroCopyUrl);
    renderAbout(typeof config.aboutUrl === 'string' ? config.aboutUrl.trim() : '');
    renderHeroBento(resolveHeroImages(config));
    renderPiCard(config.piCard);
    return loadPosts(config.fallbackThumbnail || '');
  })
  .then(renderPosts)
  .then(scrollToHash)
  .catch(() => {
    if (postList) {
      postList.appendChild(el('p', 'list-empty',
        'No posts yet. Add Markdown files under /posts and list them in posts/posts.json.'));
    }
  });
