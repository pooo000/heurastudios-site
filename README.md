# heurastudios.com

The Heura Studios marketing site: home page, Tools page, Datasets page, blog, legal pages and the old `/waitlist/` page. It's a
static site that GitHub Pages builds with Jekyll 3.10, plus a small Google Apps Script that saves form sign-ups to a
Google Sheet.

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
| `_includes/photo-header.html`, `photo-footer.html` + `photo.css` | The photo look (the home page's since Dec 2, 2026; the Tools page's, the blog's and the legal pages' since Dec 3): a page with `look: photo` in its front matter gets these in place of the header and footer above, the mountains photograph behind its header and its top (the home's hero, another page's band), and every word in Roboto Mono Light. See "The photo look" below |
| `_layouts/blog.html`, `post.html` | Blog wrapper and a single post (its band: the title, the date and author, the report) |
| `_layouts/legal.html` | The legal pages' layout (every version): the band with the title and what the page covers (or an earlier version's `note:`), then the document with its contents, read from its numbered `<h2 id>` sections |
| `index.html` + `home.css` + `home.js` | Home page (`look: photo`): the hero over the photograph (the New pill, the headline, Book a demo and Start training), the screen recording, Trusted by, Examples (the FPV drone and the robot arm), specs, the inquiry form |
| `tools/index.html` + `tools.css` + `tools.js` | Tools page: the band with the notebook's contents (every group and tool, a link each), then the tools in four groups (Write, Check, Train, Ship), what each takes and gives, and its recording |
| `_data/tools.yml` | The tools on the Tools page, in the Studio's groups and order (edit copy here, not in the HTML) |
| `datasets/index.html` + `datasets.css` + `datasets.js` | Datasets page: the app's 100 ready-made datasets by topic, search and the topic filter, and each set's preview (three rows with their credits, its source and license) |
| `openai-fine-tuning/` (`index.html`, `migrate.css`, `migrate.js`) | The OpenAI migration page: OpenAI's fine-tuning dates, a converter that turns an OpenAI fine-tuning file (JSONL) into the Studio's question,answer CSV in the browser (nothing is uploaded), and the steps to train it. The Studio's limits in `migrate.js` are the app's (`studio/projects.py`) |
| `asteria/` (`index.html`, `asteria.css`, `asteria.js`) | Heura Asteria's page and waitlist, linked from the header. With an account (first in line): sign up or log in, back to the app's Asteria waitlist (`/studio#/asteria`). Without one: the form, posted to the Apps Script as a join (Came from `/asteria/`; the GPU answer and what they'd train in What they will specialize, after "Asteria waitlist") |
| `sitemap.xml`, `robots.txt` | Every page and post for search engines (Jekyll lists them; the old waitlist page and the legal pages' dated versions are left out) |
| `_data/datasets.json` | The sets on the Datasets page, made from the app's library by `_tools/make-datasets.py` (don't edit by hand) |
| `_data/datasets_page.yml` | The Datasets page's featured row and each topic's icon |
| `recording.js` | Plays a screen recording while it's on screen, in the files for the current appearance (home and Tools) |
| `privacy/`, `terms/` + `legal.css` | Privacy Policy and Terms of Service, and their earlier versions' pages (`privacy/2026-10-15/` and so on); `_layouts/legal.html` lays them out |
| `waitlist/` | The old waitlist page (kept for old links) |
| `blog/index.html`, `_posts/`, `blog.css` | Blog list and posts (Markdown) |
| `site.css`, `site.js` | Shared by every page: color tokens, base styles, header, footer, the Appearance switch, the canvas in the side margins and the sheet under the column (screens 1360px and wider) |
| `scroll.js` + `lenis-1.3.27.min.js` | The heavy scroll, on every page (Dec 3, 2026, Ryan: "add the heavy scroll effect for the entire site"): on a computer the wheel and the trackpad move the page with weight, gliding on and easing to rest in about two-thirds of a second (Lenis 1.3.27, MIT: npm's `dist/lenis.min.js` as it ships, without its source map line; `lerp` 0.07 is the weight). Keys, the scrollbar, links, find in page, touch, a box that scrolls on its own and an open dialog keep the browser's own scroll. Off on phones and with Reduce Motion. `_tests/scroll.test.js` |
| `i18n.js` + `_data/zh.yml` (served as `i18n-zh.js`) | The language switch (Dec 14, 2026): the little 中文 / EN tab fixed at the bottom-left corner turns every page into Simplified Chinese and back, remembered per visitor (`localStorage` `ov-lang`; `?lang=zh` or `?lang=en` in a link sets it). Pages stay written in English; in Chinese, `i18n.js` swaps each piece of text for its line in `zh.yml`, including what the scripts write later (form messages, the Datasets count). Text with no line in `zh.yml` stays in English. Left in English on purpose: anything inside `data-i18n="off"` (the legal documents, blog posts, the dataset previews' rows, sources and notes), code and the screen recordings. `_tests/i18n.test.js` |
| `form.js` | Shared form logic for every form: the inquiry form, the waitlists and the footer's QOL suggestions (validation, posting, error and success messages). Loaded on every page, from `_includes/head.html` |
| `qol.js` | The footer's QOL suggestions box, on every page: its form (through `form.js`) and the suggestion growing as it's typed |
| `_backend/` | The Apps Script behind the forms: `core.js` (logic, tested in Node) and `Code.gs` (Google wiring) |
| `_tests/` | Playwright page tests (run against the Jekyll build) |
| `_tools/` | Python scripts that make the screen recordings, the logo/icon files and the Datasets page's data; `arm-example/`, the simulator behind the home page's robot arm example |
| `img/`, `reports/` | Images, recordings, report PDFs |
| `_config.yml` | Site config, including `app_url` (the app, where Log in and Start training go), `demo_url` (the Cal.com booking page behind every Book a demo) and `form_endpoint` (the Apps Script URL) |

Folders starting with `_` are never published.

## Common changes

- **A page's title, description or link preview:** the front matter at the top of the page (`title`,
  `description`, and optionally `og_title` / `og_description`). `_includes/head.html` lists every option.
- **Header, footer or logo:** edit the file in `_includes/` once. Every page picks it up.
- **New or changed English text:** add its Chinese to `_data/zh.yml` (under `text:`, the English exactly as it reads on
  the page; a sentence with a link or bold in it goes under `html:`). Until then it shows in English on the Chinese
  site, and `npm test` lists it (`_tests/i18n.test.js`).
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

## The photo look (every page)

Since Dec 2, 2026 the home page has the look of the "Corantic redesign" canvas (claude.ai, Main.dc.html), as Heura
Studios (Ryan: "rebuild the new heurastudios landing site based on the new corantic site look", then "change the
header just to training agents without machine learning specialist"); since Dec 3 every page has it (Ryan: "use the
design skill and redesign the tools page and blog page and legal pages", then "remove the floating islands for these",
then "the datasets and the waitlist are still not redesigned bro lock in"). `look: photo` turns it on, and
`_config.yml` gives it to every page by default (`look: classic` would bring back the old capsule header, pipeline
footer and islands on the fixed photograph, still in `site.css`, `_includes/header.html` and `footer.html`, unused): `_layouts/default.html` marks the root (`html.ov-photo`) and puts
`_includes/photo-header.html` and `photo-footer.html` in place of the shared header and footer, and
`_includes/head.html` adds `photo.css` and preloads a phone-sized copy of the photograph. The header and the footer
underline the page you're on (front matter `current`).

- **The hero:** the mountains photograph (`img/backdrops/mountains.webp`; under 1024px `mountains-1280.webp`, 1280 x
  720) from the top of the page to 260px above the hero's foot, fading out, under a veil (light, thicker on phones; dark
  in dark). The header sits on it (not sticky), then the New pill (the latest post: update its words and link in
  `index.html` for a new one), the headline in two lines ("Training agents without", "Machine Learning specialists"),
  Book a demo and Start training, and the recording, floating over the lake.
- **The recording** is the Studio's dark one (GitHub Dark High Contrast since Dec 5, 2026; Rosé Pine before) on light
  and dark pages alike, in a frame of its page color (`#0a0c10`, `.hm-frame` in `home.css`; `home.test.js` holds the
  frame to the first frames' own corners, so a new dark look needs both changed). On a dark page, where the recording
  is as dark as the page under it, the frame is edged with the Studio's own hairline (`#525964`).
- **Trusted by** (Dec 4, 2026, Ryan: "insert it here in this empty space but like make it like the third image", the
  third a row of companies' logos under a small line): between the recording and Specifications, on what the islands
  sit on, not an island (`.hm-trust` in `index.html` and `home.css`). "Trusted by engineering teams at" (13px, the
  secondary ink), then the logos in a row, 34px tall, centred, no links. Intel's is the file Intel sent with its
  written OK (Dec 4, to Leo; Ryan passed it on), made into `img/trusted/intel.webp` (as sent, for light pages) and
  `intel-white.webp` (reversed to white, for dark pages, which Intel's guidelines allow) by `_tools/trusted-logo.py`:
  cropped and lifted off its white, nothing else changed, the ® kept. At least the height of its "n" (~23px) stays
  clear around it. Add a company as another `<li class="hm-trust-name">` with its two `img`s (`hm-on-light`,
  `hm-on-dark`) and its name as their `alt`, only with the artwork that company sent with its written permission (not a
  copy redrawn or found online), following the conditions it came with. `home.test.js` checks the place, the line, the
  logo (file, size, proportions, clear space, light and dark, the Appearance setting) and the centring; the secondary
  text test, the line's contrast.
- **Examples** (Dec 4, 2026), under Trusted by, the first island: two machines running models trained in Heura
  Studios, both in a simulator. Each is a silent loop repainted black (`img/examples/<name>*`), what it is, three numbers and a Pause of
  its own; `recording.js` plays them as it plays the recording. On a phone, the left half of each loop (the camera and
  its boxes) at 4:3, from its own `-phone` files. The FPV drone's loop is 16 s of exam circuit 13000 from its post's
  video (`img/blog/arche-pilot-flight.mp4`, from 5 s), linking to the post; the robot arm's is 21 s of its exam run
  3001, linking to its own post ("Arche in Hardware: industrial cobots", Dec 5; there's no Arche in the cell, and the
  post says so), and `_tools/arm-example/README.md` says how it was made, with every number on the page and in the post.
- **Under the hero:** on a computer the sections are islands on the grey (`--canvas`), not on a fixed photograph; on a
  phone or a tablet they're as on every page.
- **The footer:** full width, near black over the same photograph, always dark: the logo and its line, Product, Legal
  and Contact, QOL suggestions in one row (the same form and ids as the shared footer's, so `qol.js` runs it), the
  copyright and the Appearance setting.
- **Past the ends** (the browser's bounce): the root's color is the photograph's veiled sky at the top and the footer's
  near black in the page's lower half.
- **Type:** Roboto Mono Light (300) for every word; an error and a "sent" at 400 (and a legal page's bold words and
  its table's first column). The blog's own words are DM Sans 400 and 700, its titles over the photograph included.
- **The band** (every photo-look page but the home page): the photograph behind the header and the page's title,
  fading out at the band's foot (`.ph-band` in `photo.css`), its veil a little whiter than the hero's on a computer,
  so the small print reads over the forest. The band's words line up with the column under it: a page sets `--col` on
  its `<main>` (Tools 1280px, the blog 880px, the legal pages 1080px from 1100px wide, else 880px). Under the band no
  islands: the page's own color from edge to edge, the content in a plain `.ph-body`.
  - **Tools:** under the title the notebook's contents, frosted: Write, Check, Train and Ship side by side, each a
    link to its section with its tools under it (two and two on a tablet, the four names alone on a phone). Then a
    group to a section, a hairline over each but the first, its tools two to a row, unboxed.
  - **Blog:** the list on the page (the date in its own column), a post's text in an 880px column, about 75 letters
    a line; a report to download is a frosted button in the band and a link at the end.
  - **Legal:** the title and the page's description (an earlier version's note instead, frosted); the document's
    twelve numbered sections as its contents, beside the words and staying in view from 1100px, folded at the top
    under that. The pipeline wires that ran beside the titles (Nov 2026) went with the old look.
  - **Datasets:** the title, the lead and the numbers in the band; the featured row, search and the topics (a hairline
    over each) and the ask on the page. **Asteria:** the report's line, the title, the lead and Join the waitlist in
    the band; the report and the two ways in below. **The migration page:** its line, title, lead and buttons in the
    band; the dates, the converter and the steps below. **The old waitlist:** the title and the lead in the band; the
    form and the sample chat below. Sections under a band take `.ph-sec`: a hairline over each but the first.

`_tests/photo.test.js` checks the look; `band.test.js` the other pages' band, its legibility and that there are no
islands under it; `home.test.js` the hero's words, buttons, legibility on the photograph and the recording;
`examples.test.js` the Examples.

## Media and icons

- **Screen recording** (`img/notebook-run*`; the home page plays the dark files, `-dark` and `-phone-dark`, on any page
  since Dec 2, 2026): a sample model written in its notebook's script.md, then Train v1 and
  its first run, in the real Studio, signed in as William Wu, in desktop and phone sizes, light and dark, as `.mp4`
  (H.264, for iPhones) and `.webm`, each with a `.webp` poster. 60 frames a second, at the screen's density: 2880 x
  1800 on a computer (the page at 1280 x 800), 1170 x 1800 on a phone (390 x 600). Frames that big come slower than
  that here, so the tool plays the scene slowed down (5x on a computer, 3x on a phone) and speeds the frames' times
  back up. The pointer is the tool's own, an iris arrowhead that glides and sends out a ring on a click (a fingertip
  on a phone). To re-record: `python3 _tools/record-notebook.py <app checkout> img` with `--dark`, `--phone` and
  `--phone --dark` (about 5 minutes each). Needs ffmpeg and Playwright for Python. The Studio runs with stand-ins for
  Heura Arche (it answers as its brief says) and its trainer (seconds a run, and a LoRA a real one's size); the
  caption says they're simulated. The dark files (the ones the home page plays) were last recorded Dec 6, 2026, from
  the app's `live` (08e34c7), in the dark look it has since Dec 5, GitHub Dark High Contrast (Ryan: "can you do new
  recordings for heurastudios, like the dark version? cuz we changed the actual color of it"); the pointer is that
  look's purple there. The light files, which no page plays, are still Nov 18's, from `live` 48e2b71 (Rosé Pine Dawn).
- **Tool recordings** (`img/tools/<clip>*`): one short clip per tool on the Tools page (since Dec 2, 2026 the
  notebook's tools, from script.md to Pruning), light and dark (`<clip>-dark.*`): `.mp4` (H.264), `.webm` (VP9) and
  the first frame (`.webp`). Each is a 4:3 piece of the real Studio (the page at 1280 x 800, drawn at 2x) at full size.
  Made with `_tools/record-tools-notebook.py`, which runs the app with the docs site's harness
  (heurastudios-docs `scripts/screens`: stand-ins for the trainer and the model, Fernbrook's demo notebooks) and plays
  one scene a tool, slowed down and sped back up like the home page's recording; its docstring says how. The light
  clips were recorded Dec 2 from the app's `pruning-dec1` (live c17bf63 plus Pruning) as it is: Heura Studios, Heura
  Arche. The dark clips were recorded again Dec 6 from `live` (08e34c7), in GitHub Dark High Contrast, the app's dark
  look since Dec 5: they also show what the app gained in those days (the Pruning size picked from the app's own
  list, the Output section's shorter Pruning link), which the light clips don't yet.
  (corantic.com's, the new name's preview, came from a copy with the name changed.) Pruning's small model is
  the stand-in's, as the page's small print says the runs are simulated. The old pipeline Studio's tools (Grounding to
  Playground, Oct 29) were made with `_tools/record-tools.py`; their clips are in the history.
- **The old look** (`look: classic`, no page uses it since Dec 3, 2026): side margins with the fixed photograph and
  islands on it (`body::before` in `site.css`), the capsule header (`_includes/header.html`) and the footer as a
  pipeline of Studio nodes (`_includes/footer.html`). Its tests (margins, the capsule, the pipeline footer) went with
  it; the history has them.
- **Logo and icons** (`favicon.*`, `icon-512.png`, `apple-touch-icon.png`, `og-image.png`): all drawn from one
  drawing in `_tools/make-logo.py`. Run `python3 _tools/make-logo.py` (add `--card` to also update the link-preview
  card). If the drawing changes, update the inline SVG in `_includes/logo.html` to match. The tests check that.
