/**
 * Leen Bahubayl – Portfolio (Assignment 4)
 * ------------------------------------------------------------
 * Builds on Assignment 3 and adds:
 *   - Skills generated from project tags (click a skill → filter projects)
 *   - Category chips generated from the data
 *   - Project details dialog with shareable links (#project/<slug>)
 *   - Command palette (Ctrl/⌘ + K or "/") to navigate and run actions
 *   - Language breakdown bar computed from the GitHub API data
 *   - Toast notifications, copy-to-clipboard, active-section highlight in the nav
 *   - Each feature starts independently, so one error can't break the whole page
 *
 * The file is loaded with `defer`, so the DOM is ready when it runs.
 */
'use strict';

/* ==========================================================
   1. Configuration and data
   ========================================================== */

const CONFIG = {
  githubUser: 'Leenkhalidb',
  email: 'leen.bahbail@gmail.com',
  repoCount: 6,          // how many repositories to display
  cacheMinutes: 10,      // reuse API results for this long (GitHub allows 60 requests/hour without a token)
  fetchTimeoutMs: 8000,  // give up on the API after 8 seconds
  minMessageLength: 20,  // contact form: minimum message length
};

/**
 * Projects shown on the site.
 * - category: any key from CATEGORY_LABELS (the chips are generated from what is used here)
 * - level: 'beginner' | 'advanced'
 * - date: YYYY-MM-DD
 * - code: link to the source code
 * - demo: link to a live version
 * - privateRepo: true when the code is in a private course repository (no link is shown)
 * - highlights: short bullet points shown in the details dialog 
 */
const PROJECTS = [
  {
    title: 'Portfolio – Advanced Functionality',
    description: 'Assignment 3 version of this portfolio: GitHub API integration, project filtering and sorting, form validation and saved preferences.',
    category: 'web', level: 'advanced', date: '2026-11-21',
    tags: ['HTML', 'CSS', 'JavaScript', 'REST API'],
    code: 'https://github.com/Leenkhalidb/202367830-LeenBahubayl-assignment3',
    highlights: [
      'Loads my latest repositories from the GitHub REST API with caching and friendly error messages',
      'Projects can be filtered, searched and sorted at the same time',
      'Remembers the theme, visitor name and filter choices with localStorage',
    ],
  },
  {
    title: 'Personal Portfolio',
    description: 'Responsive portfolio website built and extended across Assignments 1–2.',
    category: 'web', level: 'beginner', date: '2026-11-20',
    tags: ['HTML', 'CSS', 'JavaScript'],
    code: 'https://github.com/Leenkhalidb/202367830-LeenBahubayl-assignment2',
  },
  {
    title: 'Task Tracker',
    description: 'App that tracks tasks: type a task, add it to a list, delete tasks individually, or clear all tasks at once.',
    category: 'react', level: 'advanced', date: '2026-10-05',
    tags: ['JavaScript', 'React'],
    privateRepo: true,
    highlights: ['Add tasks to a list', 'Delete tasks one by one', 'Clear all tasks at once'],
  },
  {
    title: 'Student Registration Portal',
    description: 'Small student registration portal with a home page, an about page and a registration page.',
    category: 'react', level: 'advanced', date: '2026-10-12',
    tags: ['JavaScript', 'React'],
    privateRepo: true,
    highlights: ['Three pages: home, about and registration', 'Registration form for students'],
  },
  {
    title: 'Study Buddy',
    description: 'A simple task manager for courses.',
    category: 'react', level: 'beginner', date: '2026-10-07',
    tags: ['JavaScript', 'React'],
    privateRepo: true,
  },
];

// Display names for categories; only the ones used in PROJECTS become chips.
const CATEGORY_LABELS = {
  web: 'Web',
  react: 'React',
  mobile: 'Mobile',
  data: 'Data',
};

// Different message for each level choice
const LEVEL_MESSAGES = {
  all: 'Showing projects of every level. Pick a level to focus on beginner or advanced work.',
  beginner: 'Beginner projects: small, focused builds where I learned the fundamentals.',
  advanced: 'Advanced projects: larger builds with APIs, state management and more complex logic.',
};

// Compare functions for Array.prototype.sort, keyed by the <select> value
const SORTERS = {
  newest: (a, b) => b.date.localeCompare(a.date), // YYYY-MM-DD strings sort correctly as text
  oldest: (a, b) => a.date.localeCompare(b.date),
  'name-asc': (a, b) => a.title.localeCompare(b.title),
  'name-desc': (a, b) => b.title.localeCompare(a.title),
};

// Simple but practical email check: something@something.tld (TLD of 2+ characters)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Language bar: at most this many named languages; the rest are grouped as "Other"
const MAX_LANGUAGES = 6;

/* ==========================================================
   2. Small utilities
   ========================================================== */

const $ = (selector, root = document) => root.querySelector(selector);

/**
 * Safe wrapper around Web Storage. Reading `window.localStorage` itself can throw
 * (e.g. Safari private mode or blocked cookies), so the area is fetched lazily
 * inside try/catch. Values are stored as JSON.
 */
function createStore(getArea) {
  return {
    get(key, fallback = null) {
      try {
        const raw = getArea().getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        getArea().setItem(key, JSON.stringify(value));
      } catch {
        /* Storage full or blocked: the site still works, it just won't remember. */
      }
    },
    remove(key) {
      try {
        getArea().removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}

const local = createStore(() => window.localStorage);     // kept across visits
const session = createStore(() => window.sessionStorage); // kept until the tab closes

/** Returns a function that only runs `fn` after `wait` ms without new calls. */
function debounce(fn, wait = 250) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), wait);
  };
}

/** 75 → "1:15", 3725 → "1:02:05" */
function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

const dateFormatter = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' });

/** Formats "2026-09-20" or a full ISO timestamp as "Sep 20, 2026". */
function formatDate(value) {
  // A date-only string is parsed as UTC by default; adding a time makes it local,
  // so the day never shifts for visitors in other time zones.
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return dateFormatter.format(date);
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Task Tracker" → "task-tracker" (used in shareable project links) */
function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '') // remove accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Give every project a slug once, so links like #project/task-tracker work.
PROJECTS.forEach((project) => { project.slug = slugify(project.title); });

const categoryLabel = (key) => CATEGORY_LABELS[key] || capitalize(key);

/**
 * Creates an element and sets its text with textContent (never innerHTML),
 * so data from the API can't inject HTML into the page.
 */
function createEl(tag, { className, text, attrs } = {}) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  if (attrs) Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
  return el;
}

/** Shows a short message at the bottom of the screen for ~3 seconds. */
function showToast(message) {
  const region = $('#toast-region');
  const toast = createEl('div', { className: 'toast', text: message });
  region.append(toast);
  setTimeout(() => toast.remove(), 3200);
}

/** Copies text with the Clipboard API, falling back to a hidden textarea on older browsers. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const helper = createEl('textarea', { attrs: { readonly: '', 'aria-hidden': 'true' } });
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.append(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    helper.remove();
    return copied;
  }
}

/** Opens a <dialog> as a modal, with a fallback for browsers without showModal(). */
function openDialog(dialog) {
  if (dialog.open) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function closeDialog(dialog) {
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

/** Smoothly scrolls to a section and moves keyboard focus to its heading. */
function goToSection(id) {
  const section = document.getElementById(id);
  if (!section) return;
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const heading = section.querySelector('h1, h2');
  if (heading) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
}

/* ==========================================================
   3. Theme (state: localStorage "theme")
   ========================================================== */

function initTheme() {
  const button = $('#theme-toggle');
  const root = document.documentElement;

  const apply = (theme) => {
    root.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    button.setAttribute('aria-pressed', String(isDark));
    button.textContent = isDark ? '☀️' : '🌙';
  };

  // The inline script in <head> already chose the initial theme; sync the button with it.
  apply(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  const toggle = () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(next);
    local.set('theme', next);
    return next;
  };

  button.addEventListener('click', toggle);
  return { toggle };
}

/* ==========================================================
   4. Visitor name (state: localStorage "visitorName")
   ========================================================== */

function initVisitorName() {
  const form = $('#name-form');
  const input = $('#visitor-name');
  const error = $('#name-form-error');
  const greeting = $('#greeting-name');
  const welcome = $('#welcome-back');
  const forgetButton = $('#forget-name');

  // Letters from any language (\p{L}), spaces, apostrophes and hyphens
  const NAME_PATTERN = /^[\p{L}][\p{L} '-]{0,29}$/u;

  const render = (name) => {
    greeting.textContent = name || 'there';
    form.hidden = Boolean(name);
    welcome.hidden = !name;
  };

  render(local.get('visitorName', ''));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = input.value.trim();

    if (!name) {
      error.textContent = 'Please type your name first.';
      input.focus();
      return;
    }
    if (!NAME_PATTERN.test(name)) {
      error.textContent = 'Please use letters, spaces, apostrophes or hyphens only.';
      input.focus();
      return;
    }

    error.textContent = '';
    local.set('visitorName', name);
    input.value = '';
    render(name);
  });

  forgetButton.addEventListener('click', () => {
    local.remove('visitorName');
    render('');
    input.focus();
  });
}

/* ==========================================================
   5. Time-on-site timer (state: sessionStorage "visitStart")
   ========================================================== */

function initVisitTimer() {
  const output = $('#visit-time');

  // Store the start time once per tab, so reloading the page does not reset the timer.
  let start = Number(session.get('visitStart'));
  if (!start) {
    start = Date.now();
    session.set('visitStart', start);
  }

  let intervalId = null;

  // Elapsed time is always computed from the start timestamp, so it stays
  // accurate even if the browser delays or pauses the interval.
  const tick = () => {
    output.textContent = formatDuration(Math.floor((Date.now() - start) / 1000));
  };

  const startTicking = () => {
    tick();
    if (!intervalId) intervalId = setInterval(tick, 1000);
  };

  const stopTicking = () => {
    clearInterval(intervalId);
    intervalId = null;
  };

  // Performance: don't update the DOM while the tab is in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopTicking();
    else startTicking();
  });

  startTicking();
}

/* ==========================================================
   6. Projects: filter → search → sort
      (state: category in memory, level + sort in localStorage)
   ========================================================== */

/**
 * Pure function: takes the current state and returns the projects to show.
 * Step 1 filters by category AND level AND search text, step 2 sorts.
 */
function getVisibleProjects({ category, level, search, sort }) {
  const term = search.trim().toLowerCase();

  const filtered = PROJECTS.filter((project) => {
    const matchesCategory = category === 'all' || project.category === category;
    const matchesLevel = level === 'all' || project.level === level;
    const matchesSearch =
      term === '' ||
      project.title.toLowerCase().includes(term) ||
      project.tags.some((tag) => tag.toLowerCase().includes(term));
    return matchesCategory && matchesLevel && matchesSearch;
  });

  // filter() returns a new array, so sorting it does not change PROJECTS.
  return filtered.sort(SORTERS[sort] || SORTERS.newest);
}

/** Link buttons for a project (code / live demo), or a note when the code is private. */
function createProjectLinks(project) {
  const wrap = createEl('div', { className: 'card-actions' });
  if (project.demo) {
    wrap.append(createEl('a', {
      className: 'btn btn-small', text: 'Live demo',
      attrs: { href: project.demo, target: '_blank', rel: 'noopener' },
    }));
  }
  if (project.code) {
    wrap.append(createEl('a', {
      className: 'btn btn-ghost btn-small', text: 'Code',
      attrs: { href: project.code, target: '_blank', rel: 'noopener' },
    }));
  } else if (project.privateRepo) {
    wrap.append(createEl('span', {
      className: 'private-note', text: '🔒 Course repository (private)',
    }));
  }
  return wrap;
}

function createProjectCard(project) {
  const card = createEl('li', { className: 'card' });

  const meta = createEl('p', { className: 'card-meta' });
  meta.append(
    createEl('span', { className: `badge badge-${project.level}`, text: capitalize(project.level) }),
    createEl('span', { text: categoryLabel(project.category) }),
    createEl('time', { text: formatDate(project.date), attrs: { datetime: project.date } }),
  );

  const tags = createEl('ul', { className: 'tags', attrs: { 'aria-label': 'Technologies' } });
  project.tags.forEach((tag) => tags.append(createEl('li', { text: tag })));

  const footer = createProjectLinks(project);
  footer.prepend(createEl('a', {
    className: 'card-details',
    text: 'Details',
    attrs: { href: `#project/${project.slug}`, 'aria-label': `Details about ${project.title}` },
  }));

  card.append(
    createEl('h3', { text: project.title }),
    meta,
    createEl('p', { text: project.description }),
    tags,
    footer,
  );
  return card;
}

/** Builds the category chips from the categories actually used in PROJECTS. */
function renderCategoryChips(container) {
  const counts = PROJECTS.reduce((acc, project) => {
    acc[project.category] = (acc[project.category] || 0) + 1;
    return acc;
  }, {});

  const chips = [['all', 'All', PROJECTS.length], ...Object.keys(counts).map((key) => [key, categoryLabel(key), counts[key]])];
  const fragment = document.createDocumentFragment();
  chips.forEach(([key, label, count]) => {
    const button = createEl('button', {
      className: 'chip',
      attrs: { type: 'button', 'data-category': key, 'aria-pressed': String(key === 'all') },
    });
    button.append(label, createEl('span', { className: 'chip-count', text: count }));
    fragment.append(button);
  });
  container.textContent = '';
  container.append(fragment);
}

/** Returns a controller so other features (skills, command palette) can change the filters. */
function initProjects() {
  const list = $('#project-list');
  const count = $('#project-count');
  const empty = $('#project-empty');
  const levelMessage = $('#level-message');
  const categoryGroup = $('#category-filters');
  const levelSelect = $('#level-filter');
  const sortSelect = $('#sort-select');
  const searchInput = $('#project-search');
  const resetButton = $('#reset-filters');

  renderCategoryChips(categoryGroup);

  const state = {
    category: 'all',
    level: local.get('projectLevel', 'all'),
    sort: local.get('projectSort', 'newest'),
    search: '',
  };

  // Never trust stored values blindly: fall back to defaults if they are unknown.
  if (!(state.level in LEVEL_MESSAGES)) state.level = 'all';
  if (!(state.sort in SORTERS)) state.sort = 'newest';
  levelSelect.value = state.level;
  sortSelect.value = state.sort;

  function render() {
    const projects = getVisibleProjects(state);

    // Build all cards off-screen, then insert them in one DOM operation.
    const fragment = document.createDocumentFragment();
    projects.forEach((project) => fragment.append(createProjectCard(project)));
    list.textContent = '';
    list.append(fragment);

    empty.hidden = projects.length > 0;
    count.textContent = `Showing ${projects.length} of ${PROJECTS.length} projects`;
    levelMessage.textContent = LEVEL_MESSAGES[state.level];
    levelMessage.dataset.level = state.level;

    categoryGroup.querySelectorAll('[data-category]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.category === state.category));
    });
  }

  /** Changes part of the state, syncs the form controls, and re-renders. */
  function setFilters(changes) {
    Object.assign(state, changes);
    levelSelect.value = state.level;
    sortSelect.value = state.sort;
    searchInput.value = state.search;
    render();
  }

  function reset() {
    local.remove('projectLevel');
    local.remove('projectSort');
    setFilters({ category: 'all', level: 'all', sort: 'newest', search: '' });
  }

  // Event delegation: one listener handles every category button.
  categoryGroup.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    setFilters({ category: button.dataset.category });
  });

  levelSelect.addEventListener('change', () => {
    local.set('projectLevel', levelSelect.value);
    setFilters({ level: levelSelect.value });
  });

  sortSelect.addEventListener('change', () => {
    local.set('projectSort', sortSelect.value);
    setFilters({ sort: sortSelect.value });
  });

  // Debounced: re-render once the user pauses typing instead of on every key.
  searchInput.addEventListener('input', debounce(() => {
    state.search = searchInput.value;
    render();
  }, 200));

  resetButton.addEventListener('click', reset);

  render();
  return { setFilters, reset };
}

/* ==========================================================
   7. Skills – generated from project tags
   ========================================================== */

/** Counts how many projects use each tag: [['JavaScript', 5], ['React', 3], ...] */
function getSkillCounts() {
  const counts = new Map();
  PROJECTS.forEach((project) => {
    project.tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
  });
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function initSkills(projects) {
  const list = $('#skill-list');
  const fragment = document.createDocumentFragment();

  getSkillCounts().forEach(([skill, count]) => {
    const item = createEl('li');
    const button = createEl('button', {
      className: 'skill',
      attrs: { type: 'button', 'data-skill': skill, title: `Show projects that use ${skill}` },
    });
    button.append(skill, createEl('span', {
      className: 'chip-count',
      text: count,
      attrs: { 'aria-label': `${count} project${count === 1 ? '' : 's'}` },
    }));
    item.append(button);
    fragment.append(item);
  });
  list.append(fragment);

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-skill]');
    if (!button) return;
    const skill = button.dataset.skill;
    projects.setFilters({ category: 'all', level: 'all', search: skill });
    goToSection('projects');
    showToast(`Showing projects that use ${skill}`);
  });
}

/* ==========================================================
   8. Project details dialog + shareable links (#project/<slug>)
   ========================================================== */

function initProjectDialog() {
  const dialog = $('#project-dialog');
  const els = {
    meta: $('#project-dialog-meta'),
    title: $('#project-dialog-title'),
    description: $('#project-dialog-description'),
    highlightsWrap: $('#project-dialog-highlights-wrap'),
    highlights: $('#project-dialog-highlights'),
    tags: $('#project-dialog-tags'),
    actions: $('#project-dialog-actions'),
  };
  const HASH_PREFIX = '#project/';
  let lastFocused = null;
  let addedHistoryEntry = false; // true when opening the dialog added a browser history entry

  const findProject = (slug) => PROJECTS.find((project) => project.slug === slug);

  function fill(project) {
    els.meta.textContent = '';
    els.meta.append(
      createEl('span', { className: `badge badge-${project.level}`, text: capitalize(project.level) }),
      createEl('span', { text: categoryLabel(project.category) }),
      createEl('time', { text: formatDate(project.date), attrs: { datetime: project.date } }),
    );
    els.title.textContent = project.title;
    els.description.textContent = project.description;

    const highlights = project.highlights || [];
    els.highlightsWrap.hidden = highlights.length === 0;
    els.highlights.textContent = '';
    highlights.forEach((text) => els.highlights.append(createEl('li', { text })));

    els.tags.textContent = '';
    project.tags.forEach((tag) => els.tags.append(createEl('li', { text: tag })));

    els.actions.textContent = '';
    const shareButton = createEl('button', {
      className: 'btn btn-ghost btn-small', text: 'Copy link',
      attrs: { type: 'button' },
    });
    shareButton.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}${HASH_PREFIX}${project.slug}`;
      showToast(await copyText(url) ? 'Link to this project copied' : 'Could not copy the link');
    });
    els.actions.append(createProjectLinks(project), shareButton);
  }

  /** Opens a project by slug. `fromUrl` is true when the slug came from the address bar. */
  function open(slug, { fromUrl = false } = {}) {
    const project = findProject(slug);
    if (!project) {
      if (fromUrl) showToast('That project could not be found.');
      return;
    }
    if (!fromUrl) {
      history.pushState(null, '', `${HASH_PREFIX}${slug}`);
      addedHistoryEntry = true;
    }
    lastFocused = document.activeElement;
    fill(project);
    openDialog(dialog);
  }

  // Remove the #project/... part of the URL when the dialog closes (any way it closes):
  // step back if we added the entry, otherwise (shared link) just clean the address bar.
  dialog.addEventListener('close', () => {
    if (location.hash.startsWith(HASH_PREFIX)) {
      if (addedHistoryEntry) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    addedHistoryEntry = false;
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  });

  // Close on the ✕ button or a click on the dark backdrop around the dialog.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-close]')) closeDialog(dialog);
  });

  // "Details" links on the cards: open the dialog instead of jumping.
  document.addEventListener('click', (event) => {
    const link = event.target.closest(`a[href^="${HASH_PREFIX}"]`);
    if (!link) return;
    event.preventDefault();
    open(link.getAttribute('href').slice(HASH_PREFIX.length));
  });

  // Browser back/forward buttons and manually typed links
  const syncWithUrl = () => {
    if (location.hash.startsWith(HASH_PREFIX)) {
      open(decodeURIComponent(location.hash.slice(HASH_PREFIX.length)), { fromUrl: true });
    } else if (dialog.open) {
      closeDialog(dialog);
    }
  };
  window.addEventListener('popstate', syncWithUrl);
  syncWithUrl(); // a shared link opens the project straight away

  return { open };
}

/* ==========================================================
   9. GitHub API (cache: sessionStorage "repos:<user>",
      section visibility: localStorage "githubVisible")
   ========================================================== */

/** An error whose message is safe and friendly enough to show to visitors. */
class ApiError extends Error {
  constructor(userMessage) {
    super(userMessage);
    this.name = 'ApiError';
  }
}

/**
 * Fetches public repositories for a user and returns a simplified list
 * (all own, non-archived repos – the page decides how many to show).
 * Every failure is turned into an ApiError with a user-friendly message.
 */
async function fetchRepos(username) {
  const url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=100`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CONFIG.fetchTimeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (response.status === 404) {
      throw new ApiError(`GitHub user "${username}" was not found.`);
    }
    if (response.status === 403 || response.status === 429) {
      throw new ApiError('GitHub’s hourly request limit was reached. Please try again in a little while.');
    }
    if (!response.ok) {
      throw new ApiError(`GitHub returned an error (${response.status}). Please try again later.`);
    }

    const data = await response.json();

    return data
      .filter((repo) => !repo.fork && !repo.archived) // only my own, active work
      .map((repo) => ({
        name: repo.name,
        description: repo.description,
        url: repo.html_url,
        language: repo.language,
        stars: repo.stargazers_count,
        pushedAt: repo.pushed_at,
      }));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'AbortError') {
      throw new ApiError('GitHub is taking too long to respond. Please try again.');
    }
    if (navigator.onLine === false) {
      throw new ApiError('You appear to be offline. Check your connection and try again.');
    }
    throw new ApiError('Could not load repositories from GitHub right now. Please try again later.');
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Counts repositories per main language and returns
 * [{ name, count, percent }], largest first, extra languages folded into "Other".
 */
function getLanguageShares(repos) {
  const counts = new Map();
  repos.forEach((repo) => {
    if (repo.language) counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
  });

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = sorted.reduce((sum, [, count]) => sum + count, 0);
  if (total === 0) return [];

  const named = sorted.slice(0, MAX_LANGUAGES);
  const otherCount = sorted.slice(MAX_LANGUAGES).reduce((sum, [, count]) => sum + count, 0);
  if (otherCount > 0) named.push(['Other', otherCount]);

  return named.map(([name, count]) => ({ name, count, percent: Math.round((count / total) * 100) }));
}

function renderLanguages(repos) {
  const card = $('#language-card');
  const bar = $('#language-bar');
  const legend = $('#language-legend');
  const shares = getLanguageShares(repos);

  card.hidden = shares.length === 0;
  if (!shares.length) return;

  bar.textContent = '';
  legend.textContent = '';
  shares.forEach((share, index) => {
    // Colour follows a fixed order (--series-1, --series-2, ...); "Other" is always grey.
    const colour = share.name === 'Other' ? 'var(--series-other)' : `var(--series-${index + 1})`;
    const label = `${share.name}: ${share.count} repo${share.count === 1 ? '' : 's'} (${share.percent}%)`;

    const segment = createEl('span', { className: 'lang-seg', attrs: { title: label } });
    segment.style.flexGrow = share.count;
    segment.style.background = colour;
    bar.append(segment);

    const item = createEl('li');
    const swatch = createEl('span', { className: 'swatch', attrs: { 'aria-hidden': 'true' } });
    swatch.style.background = colour;
    item.append(swatch, share.name, createEl('span', { className: 'muted', text: ` ${share.percent}%` }));
    legend.append(item);
  });

  // The bar is one image for screen readers; the legend below repeats the values as text.
  bar.setAttribute('aria-label', `Languages: ${shares.map((s) => `${s.name} ${s.percent}%`).join(', ')}`);
}

function createRepoCard(repo) {
  const card = createEl('li', { className: 'card' });

  const title = createEl('h3');
  title.append(createEl('a', {
    text: repo.name,
    attrs: { href: repo.url, target: '_blank', rel: 'noopener' },
  }));

  const meta = createEl('p', { className: 'card-meta' });
  if (repo.language) meta.append(createEl('span', { className: 'badge', text: repo.language }));
  meta.append(
    createEl('span', { text: `★ ${repo.stars}`, attrs: { title: 'Stars' } }),
    createEl('time', { text: `Updated ${formatDate(repo.pushedAt)}`, attrs: { datetime: repo.pushedAt } }),
  );

  card.append(title, meta, createEl('p', { text: repo.description || 'No description provided.' }));
  return card;
}

function initGitHub() {
  const section = $('#github');
  const toggle = $('#github-toggle');
  const content = $('#github-content');
  const status = $('#github-status');
  const retry = $('#github-retry');
  const list = $('#repo-list');

  const showStatus = (message, type = '') => {
    status.textContent = message;
    status.className = `status ${type}`.trim();
  };

  function renderRepos(repos) {
    const shown = repos.slice(0, CONFIG.repoCount);
    const fragment = document.createDocumentFragment();
    shown.forEach((repo) => fragment.append(createRepoCard(repo)));
    list.textContent = '';
    list.append(fragment);
    renderLanguages(repos);
    showStatus(shown.length
      ? `Showing my ${shown.length} most recently updated repositories.`
      : 'No public repositories yet – check back soon!');
  }

  async function loadRepos({ force = false } = {}) {
    retry.hidden = true;

    // 1) Use the cached copy if it is recent enough (fewer requests, instant display)
    const cacheKey = `repos:${CONFIG.githubUser}`;
    const cached = session.get(cacheKey);
    const maxAgeMs = CONFIG.cacheMinutes * 60 * 1000;
    if (!force && cached && Array.isArray(cached.repos) && Date.now() - cached.savedAt < maxAgeMs) {
      renderRepos(cached.repos);
      return;
    }

    // 2) Otherwise fetch from the API
    showStatus('Loading repositories…', 'loading');
    list.setAttribute('aria-busy', 'true');
    try {
      const repos = await fetchRepos(CONFIG.githubUser);
      session.set(cacheKey, { savedAt: Date.now(), repos });
      renderRepos(repos);
    } catch (error) {
      // 3) On failure: friendly message + retry button instead of a broken section
      list.textContent = '';
      $('#language-card').hidden = true;
      showStatus(error instanceof ApiError ? error.message : 'Something went wrong while loading repositories.', 'error');
      retry.hidden = false;
    } finally {
      list.removeAttribute('aria-busy');
    }
  }

  // Show/hide the section and remember the choice
  const applyVisibility = (visible) => {
    content.hidden = !visible;
    toggle.setAttribute('aria-expanded', String(visible));
    toggle.textContent = visible ? 'Hide' : 'Show';
  };
  applyVisibility(local.get('githubVisible', true) !== false);

  toggle.addEventListener('click', () => {
    const visible = content.hidden; // it was hidden → show it now
    applyVisibility(visible);
    local.set('githubVisible', visible);
  });

  retry.addEventListener('click', () => loadRepos({ force: true }));

  // Performance: only call the API when the section is about to scroll into view.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        loadRepos();
      }
    }, { rootMargin: '300px' });
    observer.observe(section);
  } else {
    loadRepos(); // older browsers: load immediately
  }
}

/* ==========================================================
   10. Contact form (state: localStorage "contactDraft")
   ========================================================== */

const CONTACT_VALIDATORS = {
  name(value) {
    const name = value.trim();
    if (!name) return 'Please enter your name.';
    if (name.length < 2) return 'Your name must be at least 2 characters.';
    return '';
  },
  email(value) {
    const email = value.trim();
    if (!email) return 'Please enter your email address.';
    if (!EMAIL_PATTERN.test(email)) return 'That email doesn’t look right – e.g. name@example.com.';
    return '';
  },
  message(value) {
    const length = value.trim().length;
    if (length === 0) return 'Please write a message.';
    if (length < CONFIG.minMessageLength) {
      return `Your message is a bit short (${length}/${CONFIG.minMessageLength} characters).`;
    }
    return '';
  },
};

/** Placeholder for a real request (e.g. Formspree or EmailJS) – waits 0.8s to simulate it. */
function sendMessage() {
  return new Promise((resolve) => setTimeout(resolve, 800));
}

function initContactForm() {
  const form = $('#contact-form');
  const submitButton = $('#contact-submit');
  const success = $('#contact-success');
  const counter = $('#message-count');

  const fields = {
    name: form.elements.name,
    email: form.elements.email,
    message: form.elements.message,
  };
  const fieldNames = Object.keys(fields);

  // Errors are only shown for fields the user has already left ("touched"),
  // so visitors aren't greeted by red text before they start typing.
  const touched = new Set();

  function validateField(name) {
    const message = CONTACT_VALIDATORS[name](fields[name].value);
    if (touched.has(name)) {
      $(`#contact-${name}-error`).textContent = message;
      fields[name].setAttribute('aria-invalid', String(message !== ''));
    }
    return message === '';
  }

  /** Validates every field (no short-circuit) and enables Send only when all pass. */
  function updateForm() {
    const results = fieldNames.map(validateField);
    const allValid = results.every(Boolean);
    submitButton.disabled = !allValid;
    counter.textContent = `${fields.message.value.length} / ${fields.message.maxLength}`;
    return allValid;
  }

  function clearErrors() {
    fieldNames.forEach((name) => {
      $(`#contact-${name}-error`).textContent = '';
      fields[name].removeAttribute('aria-invalid');
    });
  }

  // Save what the visitor typed so a reload doesn't lose it
  const saveDraft = debounce(() => {
    const draft = {};
    fieldNames.forEach((name) => { draft[name] = fields[name].value; });
    local.set('contactDraft', draft);
  }, 400);

  const draft = local.get('contactDraft');
  if (draft && typeof draft === 'object') {
    fieldNames.forEach((name) => {
      if (typeof draft[name] === 'string') fields[name].value = draft[name];
    });
  }

  form.addEventListener('input', () => {
    success.hidden = true;
    updateForm();
    saveDraft();
  });

  // focusout bubbles (blur doesn't), so one listener covers all fields
  form.addEventListener('focusout', (event) => {
    const name = event.target.name;
    if (fieldNames.includes(name)) {
      touched.add(name);
      updateForm();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Step 1: validate everything again and show all errors
    fieldNames.forEach((name) => touched.add(name));
    if (!updateForm()) {
      const firstInvalid = fieldNames.map((name) => fields[name]).find((field) => field.getAttribute('aria-invalid') === 'true');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    // Step 2: "send" while preventing double submissions
    const senderName = fields.name.value.trim();
    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';
    await sendMessage();

    // Step 3: reset the form and confirm
    form.reset();
    touched.clear();
    clearErrors();
    local.remove('contactDraft');
    submitButton.textContent = 'Send message';
    updateForm();
    success.textContent = `Thanks, ${senderName}! Your message was received – I'll reply within 2 working days.`;
    success.hidden = false;
  });

  updateForm();
}

/** "Prefer email?" line with a copy button – only shown when CONFIG.email is valid. */
function initDirectEmail() {
  const wrap = $('#direct-email');
  if (!EMAIL_PATTERN.test(CONFIG.email)) return;

  const link = $('#direct-email-link');
  link.textContent = CONFIG.email;
  link.href = `mailto:${CONFIG.email}`;
  wrap.hidden = false;

  $('#copy-email').addEventListener('click', async () => {
    showToast(await copyText(CONFIG.email) ? 'Email address copied' : 'Could not copy – please select it manually');
  });
}

/* ==========================================================
   11. Command palette (Ctrl/⌘ + K, or "/")
   ========================================================== */

/** Builds the list of commands. `app` gives access to the other features. */
function buildCommands(app) {
  const sections = [
    ['about', 'About'], ['skills', 'Skills'], ['projects', 'Projects'],
    ['github', 'GitHub'], ['contact', 'Contact'],
  ];
  const categories = [...new Set(PROJECTS.map((project) => project.category))];

  return [
    ...sections.map(([id, label]) => ({
      group: 'Go to', label, keywords: 'section navigate jump',
      run: () => goToSection(id),
    })),
    {
      group: 'Actions', label: 'Toggle dark / light mode', keywords: 'theme dark light colour color',
      run: () => showToast(`${capitalize(app.theme.toggle())} mode on`),
    },
    ...categories.map((category) => ({
      group: 'Actions', label: `Show ${categoryLabel(category)} projects`, keywords: 'filter category',
      run: () => {
        app.projects.setFilters({ category, search: '' });
        goToSection('projects');
      },
    })),
    {
      group: 'Actions', label: 'Reset project filters', keywords: 'clear all',
      run: () => {
        app.projects.reset();
        goToSection('projects');
      },
    },
    {
      group: 'Actions', label: 'Copy link to this site', keywords: 'share url',
      run: async () => {
        showToast(await copyText(location.origin + location.pathname) ? 'Link copied' : 'Could not copy the link');
      },
    },
    {
      group: 'Actions', label: 'Open my GitHub profile', keywords: 'github repositories code',
      run: () => window.open(`https://github.com/${CONFIG.githubUser}`, '_blank', 'noopener'),
    },
    ...PROJECTS.map((project) => ({
      group: 'Projects', label: project.title, keywords: `${project.tags.join(' ')} ${project.category}`,
      run: () => app.projectDialog.open(project.slug),
    })),
  ];
}

/** True when every word of the query appears in the command's label, group or keywords. */
function matchesQuery(command, query) {
  const haystack = `${command.label} ${command.group} ${command.keywords}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}

function initCommandPalette(app) {
  const dialog = $('#command-palette');
  const input = $('#palette-input');
  const list = $('#palette-list');
  const commands = buildCommands(app);
  let results = [];
  let activeIndex = 0;

  // Show the right shortcut for the visitor's system (⌘ on Mac, Ctrl elsewhere)
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $('#palette-shortcut').textContent = isMac ? '⌘ K' : 'Ctrl K';

  function render() {
    results = commands.filter((command) => matchesQuery(command, input.value));
    activeIndex = Math.min(activeIndex, Math.max(results.length - 1, 0));

    const fragment = document.createDocumentFragment();
    let lastGroup = '';
    results.forEach((command, index) => {
      if (command.group !== lastGroup) {
        fragment.append(createEl('li', { className: 'palette-group', text: command.group, attrs: { role: 'presentation' } }));
        lastGroup = command.group;
      }
      fragment.append(createEl('li', {
        className: 'palette-item',
        text: command.label,
        attrs: {
          id: `palette-option-${index}`,
          role: 'option',
          'data-index': index,
          'aria-selected': String(index === activeIndex),
        },
      }));
    });
    if (!results.length) {
      fragment.append(createEl('li', { className: 'palette-empty', text: 'No matching commands', attrs: { role: 'presentation' } }));
    }
    list.textContent = '';
    list.append(fragment);

    if (results.length) {
      input.setAttribute('aria-activedescendant', `palette-option-${activeIndex}`);
      const active = $(`#palette-option-${activeIndex}`);
      if (active) active.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function open() {
    input.value = '';
    activeIndex = 0;
    render();
    openDialog(dialog);
    input.focus();
  }

  function run(index) {
    const command = results[index];
    if (!command) return;
    closeDialog(dialog);
    command.run();
  }

  // Keyboard shortcut to open: Ctrl/⌘ + K anywhere, or "/" when not typing in a field
  document.addEventListener('keydown', (event) => {
    // event.target can be the document itself, which has no .closest()
    const target = event.target instanceof Element ? event.target : null;
    const typing = target && target.closest('input, textarea, select, [contenteditable="true"]');
    const isShortcut = (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing);
    if (isShortcut && !dialog.open) {
      event.preventDefault();
      open();
    }
  });

  $('#palette-open').addEventListener('click', open);

  input.addEventListener('input', () => {
    activeIndex = 0;
    render();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!results.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      activeIndex = (activeIndex + step + results.length) % results.length; // wraps around
      render();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(activeIndex);
    }
    // Escape is handled by <dialog> itself.
  });

  list.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) run(Number(option.dataset.index));
  });

  list.addEventListener('mousemove', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option && Number(option.dataset.index) !== activeIndex) {
      activeIndex = Number(option.dataset.index);
      render();
    }
  });

  // Click on the backdrop closes the palette
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
}

/* ==========================================================
   12. Highlight the nav link of the section on screen
   ========================================================== */

function initScrollSpy() {
  if (!('IntersectionObserver' in window)) return;
  const links = [...document.querySelectorAll('.nav-list a')];

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => {
        const isCurrent = link.getAttribute('href') === `#${entry.target.id}`;
        if (isCurrent) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' }); // a thin band in the middle of the screen

  document.querySelectorAll('main section[id]').forEach((section) => observer.observe(section));
}

/* ==========================================================
   13. Start the app
   ========================================================== */

/** Runs one feature's setup; if it throws, the rest of the page keeps working. */
function safeInit(name, setup) {
  try {
    return setup();
  } catch (error) {
    console.error(`[portfolio] "${name}" could not start:`, error);
    return null;
  }
}

function init() {
  const theme = safeInit('theme', initTheme);
  safeInit('visitor name', initVisitorName);
  safeInit('timer', initVisitTimer);
  const projects = safeInit('projects', initProjects);
  if (projects) safeInit('skills', () => initSkills(projects));
  const projectDialog = safeInit('project dialog', initProjectDialog);
  safeInit('github', initGitHub);
  safeInit('contact form', initContactForm);
  safeInit('direct email', initDirectEmail);
  if (theme && projects && projectDialog) {
    safeInit('command palette', () => initCommandPalette({ theme, projects, projectDialog }));
  }
  safeInit('scroll spy', initScrollSpy);
  $('#year').textContent = new Date().getFullYear();
}

init();
