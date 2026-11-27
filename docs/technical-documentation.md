# Technical Documentation – Assignment 4

## 1. Overview

A static single-page application: one HTML page, one stylesheet and one script, with no frameworks, dependencies or build step. It is hosted on GitHub Pages.

| File | Responsibility |
|------|----------------|
| `index.html` | Semantic structure: header (nav, timer, search button, theme toggle), five `<section>`s (about, skills, projects, github, contact), footer, two `<dialog>`s (project details, command palette) and a toast region. A small inline script in `<head>` applies the theme before the first paint. |
| `css/styles.css` | Theme colours as CSS custom properties (light and dark), then base styles, layout, components, Assignment 4 components, and media queries. |
| `js/script.js` | All behaviour, in 13 numbered sections, with one `initX()` function per feature. `init()` starts each feature through `safeInit()`. |

### Architecture

```
                       ┌─────────────── script.js ───────────────┐
 CONFIG + PROJECTS ───►│ pure helpers: getVisibleProjects,        │
 (data)                │ getSkillCounts, getLanguageShares,       │
                       │ slugify, matchesQuery, formatDate …      │
                       │                                          │
                       │ features (initX):                        │
                       │  theme ─────────────┐                    │
                       │  projects ──────────┼──► command palette │
                       │  project dialog ────┘    (uses their     │
                       │  skills ──► projects      controllers)   │
                       │  github ──► GitHub REST API              │
                       │  contact, timer, visitor name, scroll spy│
                       └──────────────────────────────────────────┘
           localStorage / sessionStorage ◄──► createStore() (safe wrapper)
```

**Design principles**
- **Data is separate from rendering.** Projects, skills and categories all come from the `PROJECTS` array. Adding a project automatically updates the cards, chips, skills and command palette.
- **Pure functions for logic** (`getVisibleProjects`, `getSkillCounts`, `getLanguageShares`, `matchesQuery`) never touch the DOM. They are easy to test and explain.
- **Controllers instead of globals.** `initProjects()` returns `{ setFilters, reset }`, `initTheme()` returns `{ toggle }` and `initProjectDialog()` returns `{ open }`. The skills section and the command palette use these, so features talk to each other through small, clear interfaces.
- **Safe DOM building.** All elements are created with `createEl()` and `textContent`, never `innerHTML`, so text from the API cannot inject HTML or scripts (XSS).
- **Fault isolation.** `safeInit(name, setup)` wraps every feature in `try/catch`. If one feature fails, it logs a clear console message and the rest of the page keeps working.

---

## 2. New features in Assignment 4

### 2.1 Command palette (`initCommandPalette`, section 11)
- **Open:** Ctrl + K / ⌘ + K anywhere, **/** when the visitor is not typing in a field, or the **Search** button. The button shows ⌘ on Mac and Ctrl elsewhere (detected with `navigator.platform`).
- **Commands** are built by `buildCommands(app)` from the data: one per section, the theme toggle, one filter per category, reset, copy link, open GitHub, and one per project.
- **Search:** `matchesQuery()` splits the query into words, and a command matches when *every* word appears in its label, group or keywords. For example, "react show" finds *Show React projects*.
- **Keyboard:** ↑ / ↓ move the selection and wrap around (using `(i + step + n) % n`), Enter runs it, Esc closes it (native `<dialog>` behaviour), and hovering with the mouse also moves the selection.
- **Accessibility:** follows the ARIA *combobox + listbox* pattern. The input has `role="combobox"` and `aria-activedescendant` pointing to the selected `role="option"`, so screen readers announce the current choice while focus stays in the input.

### 2.2 Project details dialog + shareable links (`initProjectDialog`, section 8)
- Every project gets a **slug** from its title (`slugify('Task Tracker')` → `task-tracker`).
- **Details** links point to `#project/<slug>`. A click is intercepted and opens the dialog, and `history.pushState` puts the link in the address bar, so it can be copied.
- **Opening a shared link:** on load, `syncWithUrl()` reads `location.hash` and opens that project. An unknown slug shows a toast instead of failing silently.
- **Closing** (✕, Esc, a click on the backdrop, or the browser's Back button) always fires the dialog's `close` event. If the dialog added a history entry, the handler calls `history.back()`; otherwise it cleans the address bar with `replaceState`. Focus returns to the element that opened the dialog.
- `<dialog>` with `showModal()` provides focus trapping, Esc to close and a backdrop. `openDialog()` falls back to the `open` attribute for very old browsers.

### 2.3 Skills generated from projects (`getSkillCounts`, `initSkills`, section 7)
- Counts each tag across all projects with a `Map`, then sorts by count (most used first) and name.
- Clicking a skill calls `projects.setFilters({ category: 'all', level: 'all', search: skill })`, scrolls to Projects and shows a toast. This reuses the existing filter logic instead of duplicating it.

### 2.4 GitHub language breakdown (`getLanguageShares`, `renderLanguages`, section 9)
- Uses the repositories already fetched (no extra requests). It counts repositories per **main language** (`repo.language`) and skips repos with no language.
- Shows the top 6 languages; the rest are grouped as **Other** (grey). Percentages are rounded.
- **Chart design:** a single stacked bar (parts of a whole). Colours follow a fixed, colour-blind-checked order (`--series-1`…`--series-6`, with separate light and dark values), and segments are separated by 2 px gaps. The legend repeats every name and percentage as **text**, so colour is never the only way to tell languages apart. The bar has an `aria-label` that reads all values, and each segment has a hover tooltip (`title`).
- *Limitation:* it counts repositories, not lines of code. The exact byte counts would need one extra API request per repository.

### 2.5 Category chips from data (`renderCategoryChips`, section 6)
In Assignment 3 the chips were hard-coded (Web / Mobile / Data), so two of them always showed nothing. They are now generated from the categories that exist in `PROJECTS`, each with a count (*All 5 · Web 2 · React 3*).

### 2.6 Private repository handling (`createProjectLinks`)
The React lab repositories belong to the course organisation and are private, so visitors would get a GitHub 404. Projects marked `privateRepo: true` show "🔒 Course repository (private)" instead of a broken link. Projects can also have both a `code` and a `demo` link.

### 2.7 Smaller improvements
| Improvement | How |
|-------------|-----|
| Active nav link | `IntersectionObserver` with `rootMargin: '-45% 0px -50% 0px'` watches a thin band in the middle of the screen. The section inside it gets `aria-current="true"` on its nav link. |
| Toasts | `showToast()` adds a message to an `aria-live="polite"` region (so screen readers announce it) and removes it after about 3 s. |
| Copy to clipboard | `copyText()` uses `navigator.clipboard.writeText`, with a fallback to a hidden textarea + `execCommand('copy')`. |
| Optional direct email | Shown only when `CONFIG.email` is a valid address, with a Copy button. |
| Colour contrast | The light-theme accent, success and error colours were darkened slightly to reach at least 4.5 : 1 contrast (WCAG AA). |
| Open Graph meta tags | The link shows a proper title and description when shared. |
| `<noscript>` message | Explains that JavaScript is needed for the interactive parts. |

---

## 3. Features carried over from Assignment 3

| Feature | Summary |
|---------|---------|
| Filter → search → sort | `getVisibleProjects(state)` keeps projects that match the category **AND** the level **AND** the search text (title or tags), then sorts them with a comparison function from `SORTERS`. Rendering uses a `DocumentFragment` (one DOM update). |
| GitHub API | `fetchRepos()` with an 8 s `AbortController` timeout. Each failure (404, 403/429 rate limit, other HTTP errors, timeout, offline, anything else) becomes an `ApiError` with a friendly message and a **Try again** button. Results are cached in `sessionStorage` for 10 minutes. The request starts only when the section scrolls near the screen. |
| Contact validation | One validator per field returns `''` when the value is valid, otherwise an error message. Errors show only for fields the visitor has already left. **Send** is enabled only when all fields are valid. Submit re-validates, prevents double submission, resets the form and shows a success message. |
| Timer | The start time is stored once per tab; elapsed time is `Date.now() - start`, so it never drifts. It pauses while the tab is hidden. |
| Visitor name | Unicode-aware check `^[\p{L}][\p{L} '-]{0,29}$` (accepts Arabic names). |

### Error handling summary

| Situation | What the visitor sees |
|-----------|-----------------------|
| GitHub user not found / rate limit / server error / timeout / offline | A specific friendly message and a **Try again** button. The language bar is hidden. |
| Storage blocked (private mode) | The site works normally but doesn't remember preferences. |
| Unknown shared project link | Toast: "That project could not be found." |
| Clipboard not available | Fallback copy method; if that also fails, a toast explains it. |
| One feature throws an error | That feature is skipped and logged to the console; everything else works. |
| JavaScript disabled | `<noscript>` message; the static content is still readable. |

---

## 4. State management

All storage goes through `createStore()`, which wraps every access in `try/catch` and stores values as JSON. Restored values are validated before use.

| Key | Storage | Value | Used by |
|-----|---------|-------|---------|
| `theme` | local | `"light"` / `"dark"` | theme toggle, inline `<head>` script, command palette |
| `visitorName` | local | string | greeting |
| `projectLevel` | local | `all` / `beginner` / `advanced` | projects |
| `projectSort` | local | `newest` / `oldest` / `name-asc` / `name-desc` | projects |
| `githubVisible` | local | boolean | Show/Hide GitHub section |
| `contactDraft` | local | `{ name, email, message }` | contact form (cleared after sending) |
| `visitStart` | session | timestamp (ms) | timer |
| `repos:<user>` | session | `{ savedAt, repos[] }` | GitHub cache |
| *URL hash* | address bar | `#project/<slug>` | project dialog (shareable) |

---

## 5. Performance

| Technique | Benefit |
|-----------|---------|
| No frameworks, no web fonts (system font stack) | Very small download; text renders immediately. |
| `<script defer>` + `preconnect` to api.github.com | JavaScript never blocks the HTML; the API connection is set up early. |
| Lazy API call with `IntersectionObserver` | No network request until the GitHub section is near the screen. |
| 10-minute `sessionStorage` cache | Instant display on reload; stays under the 60 requests/hour limit. |
| Language chart uses the same response | No extra requests for the new feature. |
| Debounced search (200 ms) and draft saving (400 ms) | Fewer re-renders and storage writes. |
| `DocumentFragment` rendering + event delegation | One DOM update per list; one listener per group of buttons. |
| Timer paused while the tab is hidden | No wasted work in background tabs. |
| SVG profile image (< 1 KB) with `width`/`height` | No layout shift, tiny file. |
| CSS variables for both themes | One set of rules; no duplicated CSS. |

### Lighthouse results (deployed site)


| Category | Mobile | Desktop |
|----------|--------|---------|
| Performance | 1/1 | 1/1 |
| Accessibility | 25/27 | 25/27 |
| Best Practices | 4/4 | 4/4 |
| SEO | 5/5 | 5/5 |

---

## 6. Compatibility & testing

**Browser features used:** `fetch`, `AbortController`, `IntersectionObserver` (with fallback), `<dialog>` (with fallback), History API, Clipboard API (with fallback), `Intl.DateTimeFormat`, Unicode regex `\p{L}`, CSS Grid, custom properties, `clamp()`/`min()`. These are supported by current Chrome and Safari (desktop and mobile).

**Responsive design:** single column below 760 px; the navigation scrolls horizontally if needed; the card grid adapts automatically with `repeat(auto-fill, minmax(260px, 1fr))`; the keyboard tip is hidden on touch screens. The site respects the system dark mode (`prefers-color-scheme`) and reduced-motion (`prefers-reduced-motion`) settings.

**Automated checks done during development:** a headless Chrome test (not part of the repository) used fake GitHub responses to check the category chips, combined filters, skill click, dialog open/close with URL updates, palette search and commands, repo and language rendering, the 404 and 500 error messages, the Try again button, and contact validation. All checks passed with no console errors.

### Manual testing checklist

- [x] Command palette: Ctrl/⌘ + K and **/** open it; search, arrows, Enter and Esc work
- [x] Details opens the dialog; **Copy link** works; opening the copied link in a new tab opens that project; Back closes it
- [x] Clicking a skill filters the projects
- [x] Category chips, level, sort, search and Reset all work together
- [x] GitHub repos and language bar load; Offline mode (DevTools → Network) shows the error and Try again
- [x] Theme, name and filters are remembered after a reload
- [x] Contact form rules and success message
- [x] No broken links (all Code links open; private repos show the lock note)
- [x] Layout at 375 px, 768 px and 1280 px
- [x] Browsers: Chrome ☐  Safari ☐
- [x] No errors in the DevTools Console

---

## 7. Challenges, limitations and future work

| Status | Item |
|--------|------|
| ✅ Resolved | **Shareable dialog links + Back button:** opening adds a history entry, and closing must remove exactly one. This was solved with a flag that remembers whether the dialog added the entry. |
| ✅ Resolved | **Keyboard shortcut crash:** a key event whose target is the document (not an element) has no `.closest()`; the handler now checks `instanceof Element`. |
| ✅ Resolved | **Broken links to private course repos:** replaced by a "private repository" note. |
| ✅ Resolved | **Colour contrast:** the custom colours were adjusted to pass WCAG AA. |
| ⚠️ Not implemented | **Real email sending:** the form is a demo; it needs a service such as Formspree or EmailJS. |
| ⚠️ Not implemented | **Exact language statistics:** this would need one extra API request per repository. |
| 🔜 Future work | Move projects into a JSON file; add screenshots per project (WebP, lazy-loaded); offline support with a service worker; Arabic/English language toggle. |
