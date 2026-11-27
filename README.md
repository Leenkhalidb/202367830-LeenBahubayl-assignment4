# Leen Bahubayl – Personal Portfolio (Assignment 4)

A polished, responsive single-page portfolio built with plain HTML, CSS and JavaScript, with no frameworks and no build step. It brings together everything from Assignments 1–3 and adds a few original features: a **command palette**, **shareable project pages**, **skills generated from my projects**, and a **GitHub language breakdown**.

🔗 **Live site:** https://leenkhalidb.github.io/202367830-LeenBahubayl-assignment4/
🎥 **Presentation:** [`presentation/slides.pdf`](presentation/slides.pdf) · [`presentation/demo-video.mp4`](presentation/demo-video.mp4)

---

## Features

### From earlier assignments (improved)
| Feature | Description |
|---------|-------------|
| **Projects** | Filter by category and level, search by title or technology, and sort by date or name, all at once. The category chips are now generated from the project data, each with a count. |
| **GitHub API** | Shows my latest repositories, with a loading state, a 10-minute cache, an 8-second timeout, friendly error messages and a **Try again** button. |
| **Contact form** | Checks each field step by step (required, length, email format). **Send** is enabled only when everything is valid, and a draft is saved while you type. |
| **Saved preferences** | Theme, visitor name, filter choices, section visibility and the form draft are remembered between visits. |
| **Time on site** | A timer in the header that keeps counting across page reloads. |

### New in Assignment 4
| Feature | Why it's useful |
|---------|-----------------|
| ⌘ **Command palette** | Press **Ctrl + K** (⌘ + K on Mac) or **/** to search everything: jump to a section, open a project, filter, switch theme, copy the site link. Fully keyboard-driven, like VS Code or GitHub. |
| 🔗 **Shareable project pages** | **Details** opens a project in a dialog with its own link (e.g. `#project/task-tracker`). The link can be copied and shared, and the browser's Back button closes it. |
| 🧩 **Skills from real data** | The Skills section counts how many projects use each technology. Clicking a skill shows those projects. |
| 📊 **GitHub language breakdown** | A bar chart of the main languages across my public repositories, calculated from the API data. |
| 🔒 **Private repo handling** | Course lab repositories are private, so their cards show "Course repository (private)" instead of a link that would lead to a 404 page. |
| ✨ **Polish** | Active-section highlight in the navigation, toast messages, better colour contrast, Open Graph tags for link previews. Each feature starts independently, so one error can't break the whole page. |

## Tech stack

- **HTML5**: semantic sections, `<dialog>`, ARIA attributes
- **CSS3**: custom properties (light/dark themes), Grid, Flexbox, `clamp()`, media queries
- **JavaScript (ES2019+)**: modules organised by feature, `fetch` + `AbortController`, `IntersectionObserver`, History API, Clipboard API, Web Storage
- **API**: [GitHub REST API – list repositories for a user](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user) (public, no key needed)
- **Hosting**: GitHub Pages

## Run it locally

**Requirements:** any modern browser. Python 3 or VS Code is optional.

1. **Clone the repository**
   ```bash
   git clone https://github.com/Leenkhalidb/202367830-LeenBahubayl-assignment4.git
   cd 202367830-LeenBahubayl-assignment4
   ```
2. **Start a local server** (recommended, so the shareable links and the API behave as they do online):
   ```bash
   python -m http.server 8000
   ```
   Then open **http://localhost:8000**.
   *Alternatives:* in VS Code, right-click `index.html` → **Open with Live Server**, or simply double-click `index.html`.
3. **(Optional) Customise** the settings at the top of `js/script.js`:
   ```js
   const CONFIG = {
     githubUser: 'Leenkhalidb',  // whose repositories to show
     email: '',                  // add an address to show an "email me" line with a Copy button
     ...
   };
   ```
   Projects are edited in the `PROJECTS` array just below `CONFIG`.

No installation, build step or API key is needed.

## Deploy (GitHub Pages)

1. Push the repository to GitHub (it must be **public**).
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Source: Deploy from a branch**, **Branch: `main`**, folder **`/ (root)`**, then click **Save**.
4. After 1–2 minutes the site is live at `https://leenkhalidb.github.io/202367830-LeenBahubayl-assignment4/`.

## User guide

| I want to… | How |
|------------|-----|
| Find anything quickly | Press **Ctrl + K** / **⌘ + K** / **/**, or click **Search** in the header. Type, use **↑ ↓** to choose and **Enter** to run. **Esc** closes it. |
| Switch light / dark mode | Click 🌙 / ☀️ in the header, or type "dark" in the command palette. |
| Personalise the greeting | Type your name under *"What is your name?"* and click **Save**. Click **Not you?** to clear it. |
| See projects that use a skill | Click the skill (e.g. **React**) in the Skills section. |
| Filter and sort projects | Use the category chips, the **Level** and **Sort by** menus, and **Search**. If nothing matches, click **Reset filters**. |
| See or share a project | Click **Details** on a card, then **Copy link**. Close with ✕, **Esc**, a click outside, or the Back button. |
| Hide the GitHub section | Click **Hide** (and **Show** to bring it back). If loading fails, click **Try again**. |
| Send a message | Fill in all three fields. Errors appear under a field after you leave it, and **Send message** turns on once everything is valid. *(Demo: no email is actually sent.)* |

## Project structure

```
202367830-LeenBahubayl-assignment4/
├── README.md
├── index.html                    # page structure, dialogs, theme script
├── css/styles.css                # themes, layout, components, responsive rules
├── js/script.js                  # all behaviour, one numbered section per feature
├── assets/images/profile.svg     # profile picture / favicon (< 1 KB)
├── docs/
│   ├── ai-usage-report.md        # AI tools, usage log, declaration
│   └── technical-documentation.md
├── presentation/
│   ├── slides.pdf
│   └── demo-video.mp4
└── .gitignore
```

## AI use (summary)

I used **Claude (Opus 5.5)** to extend my Assignment 3 code with the new features, review it for bugs and accessibility issues (it found low colour contrast and links to private repositories), draft the documentation, and create the slide deck and the presentation script outline. I reviewed, tested and personalised everything, and AI-assisted commits are marked with `Assisted-by: Claude (Opus 5.5)`. The full log and declaration are in [`docs/ai-usage-report.md`](docs/ai-usage-report.md).

## Author

**Leen Bahubayl** · Student ID `202367830` · Software Engineering, KFUPM · [GitHub](https://github.com/Leenkhalidb)
