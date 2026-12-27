# Walkthroughs

A walkthrough shows how to do one task in the platform, a screenshot at a time, with the place to look at
marked on each one. You write what to do in one small file; a command opens the app in a browser, does
it, and takes the screenshots. Learn shows them as steps, as a PDF, or pinned to the side of the
platform while you work.

You need the app running on your computer (`pnpm dev`) and an account that can sign in to it.

## The commands

| Command | What it does |
| --- | --- |
| `pnpm walkthroughs new <name>` | Starts a file, `specs/<name>.yaml`, from an example. |
| `pnpm walkthroughs login` | Opens a browser window: sign in, open the project to take screenshots in, then close the window. Once per computer. |
| `pnpm walkthroughs pick --page data` | Opens the app. Click **Pick an element**, point at something: its `target:` line is copied for you. |
| `pnpm walkthroughs check` | Checks every file and says what is wrong, with its line. Changed words go in without a browser. |
| `pnpm walkthroughs generate <name>` | Takes the screenshots. Without a name, does every walkthrough. Add `--show` to watch. |
| `pnpm walkthroughs help` | Lists all this. |

Every command uses `http://localhost:3000`. To use another address, add `--url <address>`; each
address keeps its own sign-in. After sign-in the app sends you to its `NEXTAUTH_URL`
(`http://localhost:3000` in `.env.development`), so on another port start it with
`NEXTAUTH_URL=http://localhost:3001 pnpm dev -p 3001`.

A first walkthrough:

```sh
pnpm walkthroughs login
pnpm walkthroughs new upload-a-morphology
# write the steps in src/features/learn/walkthroughs/specs/upload-a-morphology.yaml
pnpm walkthroughs check
pnpm walkthroughs generate upload-a-morphology --show
```

Then commit the YAML file, `generated/<name>.json`, `public/media/learn/walkthroughs/<name>/` and `src/features/media/manifest.json`. `generate` updates the media manifest itself. Learn loads the screenshots from `media.openbraininstitute.org` (see `src/features/media/README.md`), and `pnpm dev` serves them from `public/media/`.

The screenshots show the lab name, the project name and the credits of the project you open in
`login`. Use a project made for walkthroughs, not one with your own work in it.

## The file

```yaml
title: Browse data
description: Find a neuron morphology and open it.
page: data                 # where it starts, in the project: data, workflows, ...
sections: [data]           # optional: where the toolbar recommends it (default: the page's first part)
steps:
  - title: Choose a species
    actions:
      - action: click
        target: Mouse
        title: Click Mouse
        description: Each species has **its own** atlas and data.
```

- A walkthrough has **steps**; a step has **actions**. Each action is one screenshot.
- A walkthrough's `title` takes at most 60 characters and a step's `title` at most 40, so they fit
  the PDF heading.
- `title` and `description` of an action are the words in the callout beside the mark. Both are
  optional: give one, both or none (then the callout says what the action does, such as "Click Mouse.").
- `description` is Markdown: **bold**, *italic*, `code`, [links](https://www.openbraininstitute.org),
  lists. It looks the same in Learn and in the PDF. Use `|` for several lines:

  ```yaml
  description: |
    Two things to check:
    - the **region**
    - the **species**
  ```

### The actions

| `action` | What it does | Needs `value` |
| --- | --- | --- |
| `click` | Clicks the target. | no |
| `type` | Types `value` in the target (a text field). | yes |
| `choose` | Picks `value` in the target (a drop-down). | yes |
| `point` | Marks the target, does nothing. | no |
| `highlight` | Covers a large part (a table, a panel) in a light tint and dims the rest. | no |

### The target: what to mark

Write the words you see on the screen. That is enough most of the time:

```yaml
target: Mouse
```

The app looks for a button, link, tab, field label, placeholder or text with exactly those words.
When that is not enough, use one of these forms (only one in each target):

| Form | Use it for | Example |
| --- | --- | --- |
| words | anything with its own words | `target: Download` |
| `area` | a panel or section, by its title | `target: { area: Filters }` |
| `kind` | the only table, list, dialog, menu, form, image or canvas on the screen | `target: { kind: table }` |
| `id` | an element with a test id or id | `target: { id: metadata-grid }` |
| `selector` | anything else (CSS); `pick` writes it for you | `target: { selector: '[row-id]' }` |

And to make it more exact:

- `inside: Filters` looks only inside the area with that title.
- `number: 2` takes the second match when there are several.
- `at: { x: 0.45, y: 0.5 }` clicks at that point of the target (0 to 1 across, 0 to 1 down), for a 3D
  view or a chart.

Not sure? Run `pnpm walkthroughs pick` and point at it. A target must find exactly one thing on the
screen; if it finds none or several, `generate` stops, says which, suggests close names, and saves a
screenshot of what it saw.

## When something goes wrong

| Message | What to do |
| --- | --- |
| `line 7, step 2 › action 1 › target: ...` | The file has a mistake at that line. `check` says what is wrong and suggests the right word. |
| `The sign-in to ... has run out` | Run `pnpm walkthroughs login` again. |
| `The walkthrough browser is already open` | Close the other walkthroughs window, then run again. |
| `No browser found` | Install Google Chrome, or run `pnpm exec playwright install chromium`. |
| `3 things match "Save"` | Make the target exact: `inside`, `number`, or another form from the table. |
| `nothing on the page matches "Sav"` | Look at the screenshot it saved and the `Closest:` names it suggests. |
| `not generated yet` / `its steps changed` | Run the `generate` command it shows. |
| `Blocked, as a walkthrough never changes data: POST ...` | The page tried to save something. Point at that button (`action: point`) instead of clicking it. |

Changing only words (a `title`, a `description`) needs no new screenshots: `check` copies them in.

## What a run does to your account

`generate` blocks every request that could change your data (POST, PUT, PATCH, DELETE) and lists what
it blocked; only the app's own sign-in requests (under `/api/auth/`) get through. A workflow walkthrough can still show the
**Generate** button: it points at it and does not click it.

Each run also starts the same way, so the screenshots stay the same: the browser's saved page state is
cleared, the OBI Assistant is closed, and the app is told you have no saved species or region, so
the walkthrough starts where a new user starts. Your real choice on the server is not touched.

## Your sign-in

`login` keeps the browser's sign-in in `~/.cache/obi-walkthroughs/<address>/profile`, on your
computer only, outside the repository. It works with any sign-in (GitHub, Google, Microsoft, ...)
because you sign in yourself, in a real browser window. Treat that folder like a password: never share,
zip or commit it. Delete it to sign out.

## How it works

- `specs/*.yaml`: the walkthroughs, as written. `specs/schema.json` lets an editor complete and check them.
- `generator/`: the commands. Playwright drives Chrome; screenshots are saved as AVIF. When the
  walkthrough's actions did not change, a screenshot that looks the same as before keeps its old
  file, so a new run only changes what changed. When an action changed, every screenshot is new. Two
  screenshots look the same when, both scaled to 728 px wide, fewer than 0.2 % of their pixels
  differ by more than 28 in a colour channel. In one run, an action that comes right after a `point`
  or `highlight` shares that action's screenshot when the two look the same; after a `click`, `type`
  or `choose` it always gets its own.
- `generated/*.json`: each walkthrough's file plus its screenshots and the boxes of its marks. Read by
  `content.ts`; a broken one is left out, not shown broken.
- `components/`: the Learn section, the toolbar menu and the pinned window. The mark and callout are
  drawn over the screenshot in HTML.
- `hooks/use-autoplay.ts`: Play. One clock moves the frame, the progress bar, the steps and the
  pinned window together. It waits while the PDF is open or the pinned window is folded, and pauses
  when you leave the tab.
- `hooks/use-walkthrough-pdf.ts` and `pdf.ts`: the PDF, made in the browser when asked for and kept
  in the query cache. It needs no library: `pdf.ts` writes PDF 1.4 by hand. Pages are A4 landscape,
  one per screenshot a step uses, and words that do not fit go on "(continued)" pages. Text uses
  the standard PDF fonts in WinAnsi encoding, so other characters print as `?`. PDF cannot hold
  AVIF, so the browser decodes each screenshot, one at a time, draws it at most 2184 px wide, and
  stores it as deflated RGB.
- Node runs the generator and the files it imports (`schema.ts`, `helpers.ts`, `constants.ts`,
  `types.ts`) as they are: they import each other by relative path with the `.ts` ending, never
  from `@/`.
- `content.ts` puts every manifest in the bundle, a few KB each. Past about 20 walkthroughs, load a
  walkthrough's steps when it opens instead.
