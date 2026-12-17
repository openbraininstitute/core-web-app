# Learn

The platform's help and its free courses, in one page whose sections are hexagons: tutorial videos
and a glossary, for everyone; the courses, each one deck of slides,
behind the `learn` feature flag, off by default. With the flag on, the Dev settings gear also offers
the sections still being tried out: teaching material and outside sources (lectures from World Wide
Neuro, literature from Europe PMC, articles from The Transmitter, conferences and workshops), and the
Data & Workflows Standard. The old Help page is gone: `/help` sends its tutorials and glossary
links on to the same sections here.

The courses the page leaves off are the `learn-hidden-courses` feature flag (hidden from the
Experimental Features panel), set from the Dev settings gear on the Learn page
(`courses/hooks/use-hidden-courses.ts`). The Dev settings' Sections and Appearance options are
TEMPORARY, kept in the URL, for judging the page's designs.

The other platform changes Learn tries out are feature flags of their own, off by default:

- `ai-button`: the AI assistant opened from a round "AI" button in the top menu, rather than its side
  rail;
- `course-toolbar`: the top bar drawn in the style of the courses' bar;
- `grey-menu-pills`: the top menu's links on the page's grey rather than white.

## Folders

One folder per section of the page; each has the same layout inside (`types.ts`, `constants.ts`,
`helpers.ts`, `components/`, `hooks/`), and only the page shell imports a section's components.
What two sections share sits at the root. A course figure keeps its own drawing constants and
functions in its file: each figure file is that figure's module.

```
learn/
  components/   the Learn page itself: the shell, the hexagons, the tiles, what sections share
  hooks/        use-share.ts, use-streamed.ts
  constants.ts  the sections (tiles and hexagons) and the Dev settings' options
  helpers.ts    listBox (each section's faint list box), visibleSections, shareLink
  types.ts      TLearnSection, TLearnCategory
  markdown.ts   reads the Markdown content files (front matter, every bad file named at once)
  glossary/     terms/*.md, constants.ts (URL parsers), content.ts, cell-types.ts, search.ts, components/
  courses/      catalogue.ts, progress.ts, registry.ts, settings.ts, theme.ts, fonts.ts,
                constants.ts (mini figure focus), helpers.ts (course link, progress share)
                slides/       each course's slides
                components/   the deck, the preview, the settings menu, the slider
                walkthrough/  the slide player
                figures/      one folder per course, and shared/
                widgets/      the interactive figures courses share, helpers.ts
                simulation/   the models behind the figures
                hooks/
  sources/      lectures, conferences, articles, literature, constants.ts (credits), components/
  workflows/    workflows.ts, components/
  tutorials/    videos/*.md, constants.ts, content.ts, helpers.ts, types.ts, components/
  walkthroughs/ specs/*.yaml, generator/ (pnpm walkthroughs), generated/*.json, pdf.ts, components/: see its README
  teach/        topics.ts, components/
```

## Pages and files

- `/app/virtual-lab/<lab>/<project>/learn`: the Learn page (`components/learn-page.tsx`), reached from the
  project's top menu. `?course=<id>` picks the course on show, which comes with one of its figures,
  live (`preview` in the catalogue, drawn by `courses/components/course-preview.tsx`).
- `/app/learn/<id>?from=<Learn page>&slide=<n>`: a course, full screen, outside the project's
  chrome. `from` is where it leads back to; `slide` resumes it.
- `courses/catalogue.ts` lists the courses: those in development, and the rest under Rough / Misc.
  `courses/slides/` holds each one's slides. A course can have a look of its own (`style`): the children's
  brain-modeling course is on a warm page (`learn.css`, `data-course-style="kids"`),
  with Nori the neuron (`courses/components/buddy.tsx`) beside its slides.
- The glossary is the old Help glossary, nothing added: its 16 Sanity entries, one Markdown file
  per term in `glossary/terms/<id>.md` (front matter `term`, `category`, `type`, `status`, then the
  text, a blank line between paragraphs; `**bold**`, links and `- ` lists), in its sections Data
  and Artifact; and its Cell section, M-type and E-type, each listing every type read from
  entitycore (`glossary/cell-types.ts`, kept in memory for an hour). `glossary/content.ts` bundles the files with
  `import.meta.glob` (the `*.md` `?raw` rule in `next.config.ts`) and checks them once when it loads:
  a bad file fails the build and its test (`glossary/content.test.ts`).
- The tutorials are built the same way: one Markdown file per video in `tutorials/videos/<slug>.md`,
  front matter only (`title`, `order`, `category`, `video`, `poster`), each poster a WebP in
  `public/images/learn/tutorials/`. `tutorials/content.ts` checks them when it loads (fields,
  category, no `order` twice, the default video is there). The Learn page, the project home's
  Tutorials pages and the left menu's count all read `TUTORIALS`; nothing asks Sanity for them.
  The glossary's state is in the URL (`q`, `field`, `term`; parsers in `glossary/constants.ts`,
  shared by both sides through nuqs). The page hands the client `LearnPage` two server-rendered slots,
  each behind its own `<Suspense>`: `GlossaryResults` and `GlossaryTerm`
  (`glossary/components/glossary.tsx`) read the URL and render the list or the term. They are not
  kept with `'use cache'`: the m-types and e-types are read with the user's sign-in, which a cache
  entry cannot read, so `getGlossaryTerms` keeps them in memory for an hour instead.
  Search (`glossary/search.ts`) is Fuse.js on the server, one index per term list, never sent to
  the browser: the name weighs more than the text, an exact name first. The client part (`glossary/components/glossary-controls.tsx`) is the search
  box and chips, which write the URL in a transition (typing debounced, the old list dimmed
  until the new one is in), and the links that open a term.
- `courses/progress.ts` keeps where the learner got to in localStorage (`learn/progress/v1`), until progress
  has a home on the platform.
- The figures' data (about 7 MB: the 3D figure's meshes and neurons, and the validation course's
  pictures and films) is in `public/static/learn/`.
- Learn has no typefaces of its own: its words are in the platform's. A canvas cannot resolve a CSS
  variable, so `courses/fonts.ts` reads the platform's font from the page once, for the drawings.

## How the courses are drawn

- A course's settings and theme live on its root (`[data-learn-root]`), not on `<html>`, and OBI's
  look is the default. `src/styles/learn.css` styles that root and nothing outside it. Only Learn's
  two routes import it, so the rest of the platform never downloads it; its `quiet-notes` variant
  is in `globals.css`, where Tailwind needs it.
- The figures' full-page canvases are portalled into the root, which stacks its own layers.
- A figure shown outside its course, inside `Embedded` (`courses/embedded.ts`), keeps to its box
  whatever the spill setting, and leaves the arrow keys to the page. `.learn-figure` styles it in
  the OBI theme, at the page's own rems.
- The walkthrough (`courses/walkthrough/walkthrough.tsx`) opens on a given slide, reports each
  slide it shows, and leads back to the Learn page. A course's closing slide can link to another
  course by its id, or, naming none, to the Learn page.
- Each course's figure is registered in `courses/registry.ts`, and a slide names it as
  `<course>:<step>`.
- The Python figure renders its side panels as components, which the React Compiler needs.
