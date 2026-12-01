# Learn

The platform's help and its free courses, in one page whose sections are hexagons: tutorial videos,
walkthroughs, a glossary and the AI assistant's chat tools, for everyone; the courses, each one deck of slides,
behind the `learn` feature flag, off by default. With the flag on, the Dev settings gear also offers
the sections still being tried out: teaching material and outside sources (lectures from World Wide
Neuro, literature from Europe PMC, articles from The Transmitter, conferences and workshops), and the
Data & Workflows Standard. The old Help page is gone: `/help` sends its tutorials, glossary and AI
chat tools links on to the same sections here.

Learn's own settings (`learn-settings.ts`) are set from the Dev settings gear on the Learn page and
kept in the `learn-settings` cookie, so that pages render with them on the server: the courses the
page leaves off. The cookie keeps only what differs from the defaults, and is written from the
browser, so a change shows at once. The Dev settings' Sections and Appearance options are TEMPORARY,
kept in the URL, for judging the page's designs.

The other platform changes Learn tries out are feature flags of their own, off by default:

- `ai-button`: the AI assistant opened from a round "AI" button in the top menu, rather than its side
  rail;
- `course-toolbar`: the top bar drawn in the style of the courses' bar;
- `grey-menu-pills`: the top menu's links on the page's grey rather than white.

## Pages and files

- `/app/virtual-lab/<lab>/<project>/learn`: the Learn page (`ui/learn-page.tsx`), reached from the
  project's top menu. `?course=<id>` picks the course on show, which comes with one of its figures,
  live (`preview` in the catalogue, drawn by `ui/course-preview.tsx`).
- `/app/learn/<id>?from=<Learn page>&slide=<n>`: a course, full screen, outside the project's
  chrome. `from` is where it leads back to; `slide` resumes it.
- `walkthroughs.ts` lists the walkthroughs: each a screenshot per step with where to click, a narrated
  video (`public/videos/walkthroughs/`) and a PDF made in the browser (`walkthrough-pdf.ts`). One
  pinned from Learn, or from the footprints button in the top menu, floats over every page of the
  project (`ui/pinned-walkthrough.tsx`), kept in the tab's sessionStorage.
- `catalogue.ts` lists the courses: those in development, and the rest under Rough / Misc.
  `slides/` holds each one's slides. A course can have a look of its own (`style`): the children's
  brain-modeling course is set in Fredoka on a warm page (`learn.css`, `data-course-style="kids"`),
  with Nori the neuron (`ui/buddy.tsx`) beside its slides.
- `progress.ts` keeps where the learner got to in localStorage (`learn/progress/v1`), until progress
  has a home on the platform.
- The figures' data (about 7 MB: the 3D figure's meshes and neurons, and the validation course's
  pictures and films) is in `public/static/learn/`. `fonts.ts` loads the courses' typefaces.

## How the courses are drawn

- A course's settings and theme live on its root (`[data-learn-root]`), not on `<html>`, and OBI's
  look is the default. `src/styles/learn.css` styles that root and nothing outside it. Only Learn's
  two routes import it, so the rest of the platform never downloads it; its `quiet-notes` variant
  is in `globals.css`, where Tailwind needs it.
- The figures' full-page canvases are portalled into the root, which stacks its own layers.
- A figure shown outside its course, inside `Embedded` (`components/embedded.ts`), keeps to its box
  whatever the spill setting, and leaves the arrow keys to the page. `.learn-figure` styles it in
  the OBI theme, at the page's own rems.
- The walkthrough (`components/walkthrough/Walkthrough.tsx`) opens on a given slide, reports each
  slide it shows, and leads back to the Learn page. A course's closing slide can link to another
  course by its id, or, naming none, to the Learn page.
- Each course's figure is registered in `components/courses/registry.ts`, and a slide names it as
  `<course>:<step>`.
- The Python figure renders its side panels as components, which the React Compiler needs.
