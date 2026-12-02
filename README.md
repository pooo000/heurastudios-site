# corantic.com

The Corantic marketing site: home page, Tools page, Datasets page, blog, legal pages and the old `/waitlist/` page. It's a
static site that GitHub Pages builds with Jekyll 3.10, plus a small Google Apps Script that saves form sign-ups to a
Google Sheet.

## The Corantic copy (Dec 2, 2026)

The heurastudios.com site with the company renamed from Heura Studios to Corantic (made on the `corantic` branch,
merged into `main` and live at corantic.com since Dec 2, 2026).

- **corantic.com:** registered at Squarespace Domains, DNS there: four A records to GitHub Pages
  (185.199.108-111.153) and `www` CNAME pooo000.github.io.
- **heurastudios.com** and www redirect here with a 301, path and query kept: a Cloudflare Redirect Rule in the
  heurastudios.com zone ("heurastudios.com to corantic.com"), which only works because those two hosts' records are
  proxied (orange cloud). app., docs. and the mail records are untouched.

- **Renamed:** every page, post, tab title, meta tag, the header and footer, the current Terms and Privacy Policy, the
  link-preview card (`og-image.png`), and the site's own address (`CNAME`, `url` in `_config.yml`, the sitemap, robots,
  JSON-LD): corantic.com.
- **Kept on purpose:** the models' name (Heura Arche, Heura Asteria, Heura Aniketos); the app's address (`app_url`,
  app.heurastudios.com) and the docs, until they move; every email address (@heurastudios.com), until mail runs on
  corantic.com; the dated legal versions (`/terms/2026-*/`, `/privacy/2026-*/`), records of what people agreed to, whose
  note now says Ostravanne and Heura Studios are now Corantic; the Apps Script (`_backend/`, deployed separately); the
  scripts in `_tools/`; the blog's URLs (one post's address still says heura-studios, so old links keep working).
- **Pictures:** where the app's own name showed in a picture the site uses (the home page's recording and its posters,
  the Base model tool's clip, the old waitlist page's chat card, a blog screenshot), the words were redrawn as
  Corantic in the same font, size and color, frame by frame for the recordings (the Base model clip only where its
  dialog doesn't cover them). The real app still says Heura Studios: re-record these once it says Corantic (see
  Media and icons). The `img/studio-*` screens no page uses still show the old name.
- **Before it goes live:** have the Terms and Privacy Policy checked. They name Corantic as the company and still use
  "Heura" as its short name; both must match the registered company.
- `_tests/brand.test.js` checks that no built page but the dated legal versions says Heura Studios.

## Quick start

```sh
gem install 'jekyll:3.10.0' kramdown-parser-gfm webrick   # once
npm install && npx playwright install chromium            # once, for the tests

npm run serve    # http://localhost:4000, rebuilds on save
npm test         # backend + page tests
```

Pushing to `main` deploys (GitHub Pages, about a minute). CI runs `npm test` on every push and pull request.

## Where things are

| Path | What it is |
| --- | --- |
| `_layouts/default.html` | The page shell every page uses: `<head>`, header, page content, footer |
| `_includes/head.html` | Everything in `<head>`: meta and link-preview tags, the theme script, fonts, CSS and JS |
| `_includes/header.html`, `footer.html`, `logo.html` | The shared header (the sections, then Log in, the app's, and Book a demo, the booking page), footer (with the QOL suggestions box at its bottom) and logo |
| `_layouts/blog.html`, `post.html` | Blog wrapper and a single post |
| `index.html` + `home.css` + `home.js` | Home page: hero (with Book a demo and Start training), screen recording, specs, the inquiry form |
| `tools/index.html` + `tools.css` + `tools.js` | Tools page: every Studio tool, what it takes and gives, and its recording |
| `_data/tools.yml` | The tools on the Tools page, in the Studio's groups and order (edit copy here, not in the HTML) |
| `datasets/index.html` + `datasets.css` + `datasets.js` | Datasets page: the app's 100 ready-made datasets by topic, search and the topic filter, and each set's preview (three rows with their credits, its source and license) |
| `openai-fine-tuning/` (`index.html`, `migrate.css`, `migrate.js`) | The OpenAI migration page: OpenAI's fine-tuning dates, a converter that turns an OpenAI fine-tuning file (JSONL) into the Studio's question,answer CSV in the browser (nothing is uploaded), and the steps to train it. The Studio's limits in `migrate.js` are the app's (`studio/projects.py`) |
| `asteria/` (`index.html`, `asteria.css`, `asteria.js`) | Heura Asteria's page and waitlist, linked from the header. With an account (first in line): sign up or log in, back to the app's Asteria waitlist (`/studio#/asteria`). Without one: the form, posted to the Apps Script as a join (Came from `/asteria/`; the GPU answer and what they'd train in What they will specialize, after "Asteria waitlist") |
| `sitemap.xml`, `robots.txt` | Every page and post for search engines (Jekyll lists them; the old waitlist page and the legal pages' dated versions are left out) |
| `_data/datasets.json` | The sets on the Datasets page, made from the app's library by `_tools/make-datasets.py` (don't edit by hand) |
| `_data/datasets_page.yml` | The Datasets page's featured row and each topic's icon |
| `recording.js` | Plays a screen recording while it's on screen, in the files for the current appearance (home and Tools) |
| `privacy/`, `terms/` + `legal.css` | Privacy Policy and Terms of Service |
| `waitlist/` | The old waitlist page (kept for old links) |
| `blog/index.html`, `_posts/`, `blog.css` | Blog list and posts (Markdown) |
| `site.css`, `site.js` | Shared by every page: color tokens, base styles, header, footer, the Appearance switch, the canvas in the side margins and the sheet under the column (screens 1360px and wider) |
| `form.js` | Shared form logic for every form: the inquiry form, the waitlists and the footer's QOL suggestions (validation, posting, error and success messages). Loaded on every page, from `_includes/head.html` |
| `qol.js` | The footer's QOL suggestions box, on every page: its form (through `form.js`) and the suggestion growing as it's typed |
| `_backend/` | The Apps Script behind the forms: `core.js` (logic, tested in Node) and `Code.gs` (Google wiring) |
| `_tests/` | Playwright page tests (run against the Jekyll build) |
| `_tools/` | Python scripts that make the screen recordings, the logo/icon files and the Datasets page's data |
| `img/`, `reports/` | Images, recordings, report PDFs |
| `_config.yml` | Site config, including `app_url` (the app, where Log in and Start training go), `demo_url` (the Cal.com booking page behind every Book a demo) and `form_endpoint` (the Apps Script URL) |

Folders starting with `_` are never published.

## Common changes

- **A page's title, description or link preview:** the front matter at the top of the page (`title`,
  `description`, and optionally `og_title` / `og_description`). `_includes/head.html` lists every option.
- **Header, footer or logo:** edit the file in `_includes/` once. Every page picks it up.
- **A new page:** create `something/index.html` with front matter (`layout: default`, `title`, `description`, and
  `css:` / `js:` for any page-specific files), then write the page's `<main>…</main>`.
- **A tool on the Tools page:** edit `_data/tools.yml`. A new tool also needs its recording (`clip:`, see below).
- **The Datasets page's sets:** they're the app's library (`studio/dataset_library/` in pooo000/heurastudios-app). After it
  changes, run `python3 _tools/make-datasets.py <app checkout>` on a checkout of the app's `live` and commit
  `_data/datasets.json`. The tool stops, saying why, when a set's samples, credits, licenses or topics don't fit the page
  (a new topic needs an icon in `_data/datasets_page.yml` first). The featured row is `featured:` there. The page shows
  each set's preview only: downloads stay in the app, behind log-in.
- **The forms' endpoint:** `form_endpoint` in `_config.yml`.
- **Colors:** tokens at the top of `site.css`. Every color has a light, dark and high-contrast value. The site is
  black and white only.

## Forms and the sheet

Sign-up is open to anyone (since Nov 18, 2026): Log in (the header) and Start training (the hero and the footer; it was
Sign up until Nov 26) go to the app (`app_url`). Book a demo (the header and the hero, since Nov 26) opens the "Heura
Studios demo" event on Ryan's Cal.com (`demo_url`; a Google Calendar booking page until Nov 27): 30 minutes on Google
Meet. The home page's form is for inquiries, questions sent to the founders without emailing them. Every page's footer
ends with **QOL suggestions** (Nov 27): a suggestion and, if they like, an email, sent to contact@heurastudios.com.

Every form posts to one Apps Script web app (`form_endpoint`). The home page's inquiry form sends `kind=inquiry`
(name, email, company, role, message); the footer's QOL suggestions box sends `kind=suggestion` (suggestion, email if
given, and the page it was sent from); the waitlist page sends an email and a company. With JS, `form.js` posts with
`js=1` and shows the JSON result in place. Without JS, the browser posts the form and the script answers with a plain
page.

The sheet ("Heura waitlist") and its bound Apps Script project of the same name are in ryan@heurastudios.com's
Google Drive, since Nov 8, 2026; they run as that account. Every inquiry is emailed to ryan@, william@, tsun@ and
ethan@heurastudios.com (`FOUNDERS` in `_backend/core.js`), with the person who asked as the reply-to, however many
times the same email writes; so is each new request for access from the old form (`kind=request`, still taken). Every
QOL suggestion is emailed to contact@heurastudios.com (`CONTACT` in `_backend/core.js`), its subject the suggestion's
first line, with the person's email as the reply-to when they gave one. A waitlist join, a bot and a refused or
turned-away post send no email.

Inquiries go on the sheet's **Inquiries** tab, one row each: Sent at, Email, Name, Company, Role, Question, Came from
(`setup()` makes the tab; the first inquiry makes it too if setup hasn't run). Suggestions go on its **Suggestions**
tab, the same way: Sent at, Suggestion, Email, Page. The first tab keeps one row per email
for the waitlist and the old requests for access: Joined at, Email, Company, Came from, Name, Role, What they will
specialize. Signing up again doesn't add a row. "Came from" is the page's utm query, the page on this site that linked
them, or the other website that did. A visit to the `/exec` address answers `{"ok":true,"service":"Heura waitlist",
"inquiries":true,"suggestions":true}` once the version that takes suggestions is deployed.

Spam protection: a hidden honeypot field, a limit of 60 new rows a minute, and a leading `'` on any cell that would
start a spreadsheet formula.

**Deploying a backend change:** paste `core.js` (as a script file named `core`) and `Code.gs` into the Apps Script
project. Run `setup()` once (it adds any missing header cell, and the Inquiries and Suggestions tabs), then Deploy >
Manage deployments > Edit > Version: New version. The `/exec` URL stays the same.

## Writing a blog post

1. On GitHub, open `_posts` and choose **Add file > Create new file**.
2. Name it `YYYY-MM-DD-short-name.md` (lowercase, dashes). It will be at heurastudios.com/blog/short-name/.
3. Start with these lines. Leave out `report` if there's no PDF. Then write the post in Markdown below them.

   ```
   ---
   title: "What we learned from Arche 0.22"
   description: "One or two sentences. The blog list, search results and link previews show it."
   author: Ryan
   report: /reports/heura-eval-005.pdf
   ---
   ```

4. **Commit changes.** The site updates in about a minute.
5. For a report, upload the PDF to `reports/` with the name from the `report` line. For a picture, upload it to
   `img/blog/` and use `![What the picture shows](/img/blog/name.png)`.

If the front matter is broken (a missing `---`, or a title containing a colon but no quotes), GitHub emails the
error and the site keeps its last good version. Fix the file and commit again.

## Media and icons

- **Screen recording** (`img/notebook-run*`): a sample model written in its notebook's script.md, then Train v1 and
  its first run, in the real Studio, signed in as William Wu, in desktop and phone sizes, light and dark, as `.mp4`
  (H.264, for iPhones) and `.webm`, each with a `.webp` poster. 60 frames a second, at the screen's density: 2880 x
  1800 on a computer (the page at 1280 x 800), 1170 x 1800 on a phone (390 x 600). Frames that big come slower than
  that here, so the tool plays the scene slowed down (5x on a computer, 3x on a phone) and speeds the frames' times
  back up. The pointer is the tool's own, an iris arrowhead that glides and sends out a ring on a click (a fingertip
  on a phone). To re-record: `python3 _tools/record-notebook.py <app checkout> img` with `--dark`, `--phone` and
  `--phone --dark` (about 5 minutes each). Needs ffmpeg and Playwright for Python. The Studio runs with stand-ins for
  Heura Arche (it answers as its brief says) and its trainer (seconds a run, and a LoRA a real one's size); the
  caption says they're simulated. Last recorded Nov 18, 2026, from the app's `live` (48e2b71): Rosé Pine Dawn in
  light, Rosé Pine in dark.
- **Tool recordings** (`img/tools/<clip>*`): one short clip per tool on the Tools page (since Dec 2, 2026 the
  notebook's tools, from script.md to Pruning), light and dark (`<clip>-dark.*`): `.mp4` (H.264), `.webm` (VP9) and
  the first frame (`.webp`). Each is a 4:3 piece of the real Studio (the page at 1280 x 800, drawn at 2x) at full size.
  Made with `_tools/record-tools-notebook.py`, which runs the app with the docs site's harness
  (heurastudios-docs `scripts/screens`: stand-ins for the trainer and the model, Fernbrook's demo notebooks) and plays
  one scene a tool, slowed down and sped back up like the home page's recording; its docstring says how. The clips of
  Dec 2 were recorded from the app's `pruning-dec1` (live c17bf63 plus Pruning) in a scratch copy with the new name on
  screen (the Shear mark, "Arche" for "Heura Arche"); Pruning's small model is the stand-in's, as the page's small
  print says the runs are simulated. The old pipeline Studio's tools (Grounding to Playground, Oct 29) were made with
  `_tools/record-tools.py`; their clips are in the history.
- **Side margins and the sheet:** on screens 1360px and wider, the Studio's canvas (its grey and dot grid) fills the
  margins and stays still while the page scrolls (`body::before` in `site.css`, fixed), and the column is a sheet
  on it, the page's color with an edge (`main::before`). The header covers only the column, as the sheet's top
  (`.ov-top::before`), so beside it the canvas runs up to the top of the screen.
- **Pipeline wires** (`_includes/wires.html`): decoration that makes a box a node on a pipeline, wires running in
  from the screen's left edge and out past its right edge, beside each legal page's title (from 1100px, `legal.css`).
- **The footer is a pipeline** (`_includes/footer.html`, styled in `site.css`): its sections are Studio nodes on
  the Studio's dark canvas, wired in order and across. Wires that pass a node run under or over it (`.ov-lane`);
  the nodes sit at fixed heights, so moving one means moving its wires' ends too. On a phone the nodes stack.
  `_tests/margins.test.js` checks all of this.
- **Logo and icons** (`favicon.*`, `icon-512.png`, `apple-touch-icon.png`, `og-image.png`): all drawn from one
  drawing in `_tools/make-logo.py`. Run `python3 _tools/make-logo.py` (add `--card` to also update the link-preview
  card). If the drawing changes, update the inline SVG in `_includes/logo.html` to match. The tests check that.
