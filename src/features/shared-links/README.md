# Shared links

People share workspace URLs (`/app/virtual-lab/{lab}/{project}/...`) by copying them from the address bar. When someone opens a link to a workspace they cannot enter, this feature sends them, on the server and in one redirect, to the same page in a workspace they can enter. If that is not possible, it shows a 403 that says why.

Members are not affected: the check costs them no extra request.

## Flow

```
open link
  → proxy: logged in?                 no  → login (link kept as callbackUrl)
  → proxy stamps the URL on the request (x-obi-request-url)
  → [projectId] layout: getProject + getUserGroups, in parallel
  → shouldRehome?                     no  → render the page
  → detail-view link?                 no  → same page in a fallback workspace
  → getEntity(id)
      403/404                         → 403 "this item is private"
      other failure                   → treated as a non-detail link
      public                          → same page in a fallback workspace
      private, user in its project    → same page in that project
      private, otherwise              → 403 "this item is private"
```

The fallback workspace is the first candidate that exists: the recent workspace, then each project the user can enter. The workspace that failed is never a candidate.

## When the layout rehomes (`shouldRehome`)

| Situation | Result |
|---|---|
| User has no groups (new user) | No: the old `/sync` flow and its setup wizard |
| Project loaded, user is a member, admin or waitlisted | No: the page renders |
| Project loaded, user is not a member | Yes |
| `getProject` answers 403 or 404 | Yes |
| `getProject` fails another way (502, timeout) | No: the old `/sync` fallback |

## Which links count as entity links

`getLinkedEntityId` reads the entitycore id from:

- `data/view/{type}/{id}/...`
- `notebooks/view/{type}/{id}/...`
- `workflows/view/{type}/{id}/...`
- `logbook/{logId}/...` (a log is an entitycore `research_log`; only `page/{pageId}` belongs to the logbook service)

Every other page is mapped with `buildWorkspaceSwitchUrl` (`src/utils/workspace-switch-url.ts`), the same rules the workspace switcher uses. For example, data lists keep their filters, reports, learn and the get-started pages are kept as they are, and team, credits and activities go to the project home.

## Files

| File | Role |
|---|---|
| `constants.ts` | Header name and the 403 reasons. No imports, so `src/proxy.ts` can use it |
| `types.ts` | Feature types |
| `helpers.ts` | Pure routing rules: `shouldRehome`, `listFallbackWorkspaces`, `resolveSharedLinkDestination`, ... |
| `server.ts` | Server-only I/O: reads the header, calls entitycore and the workspace manager, checks that the target project exists |
| `src/app/app/virtual-lab/[virtualLabId]/[projectId]/layout.tsx` | Calls `shouldRehome` and redirects |
| `src/app/app/virtual-lab/forbidden/page.tsx` | The 403, with a message per `?reason=` |

## Guarantees

- **No loops.** Every redirect target passes the same access check as the guard and is checked to exist (`project(uuid:)`) before the redirect. The 403 page is outside the guarded layout.
- **No spoofing.** The proxy always overwrites `x-obi-request-url`, and `readSharedLink` accepts only a same-origin path under `/app/virtual-lab/`.
- **No open redirect.** `/sync?redirectUrl=` follows only a same-origin path (`parseInternalUrl` in `src/utils/path.ts`).
- **Cost.** The layout fetches the project and the memberships (`viewer.memberships`) in parallel. A non-member adds two requests run in parallel (recent workspace, entity) and then one `project(uuid:)` read per fallback candidate, one at a time, at most 3.

## Extending

- **A new detail view backed by entitycore:** add its section to `getLinkedEntityId`.
- **A new page that is the same in every project:** add a strategy in `buildWorkspaceSwitchUrl`.
- **A new 403 message:** add a reason to `ForbiddenReason` and its text in the forbidden page.

## Tests

- `src/__tests__/shared-links/helpers.test.ts`: the routing rules.
- `src/__tests__/shared-links/server.test.ts`: the server function with mocked services (fallback order, deleted projects, entity 403 vs 502).
- `src/__tests__/utils/path.test.ts` and `src/__tests__/utils/workspace-switch-url.test.ts`.

## Known limits

- A new user with no groups goes through setup and lands on the new project home. The link is not kept, because the setup wizard does not read `redirectUrl`.
- Not tried live: whether the logbook service serves a public log's pages to a user from another project.
