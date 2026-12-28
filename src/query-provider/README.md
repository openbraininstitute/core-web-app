# First data of a page

A project page comes with the data it shows first. The server asks for that data, waits a short time and sends it inside the page. In the browser `useQuery` finds it there, so the page draws with data and does not ask a second time.

This happens only when the browser opens the page itself. A link inside the app opens its page at once and the browser asks for the data. For some links it asks earlier, while the mouse is on them.

## How the data travels

1. **Ask.** A layout or a page names its first queries with `addFirstQueries`, or with `<FirstQueries>` when it must not wait itself. `addFirstData` does the same for any promise.
2. **Wait.** `waitForFirstData` waits until they are in, 250 ms at most. A listing gives its rows 600 ms.
3. **Send.** `HydrateClient` writes the data into the page. `only` sends the queries that have their data. `streamed` also sends the ones that still load: their data follows in the same response.
4. **Fill.** `HydrateNow` puts the data in the browser's query client before the page draws.
5. **Read.** The component calls `useQuery` with the same key and finds the data.

Data that is too late is not lost. A query of `only` is asked for by the browser, as before.

## Add first data to a page

Put the query in a function that both sides import, so its key cannot differ:

```tsx
// queries.ts, without 'use client'
export const savedSelectionQuery = () => ({
  queryKey: keyBuilderHierarchy.hierarchyPreference(),
  queryFn: () => getWorkspaceHierarchySpeciesPreference(),
});

// layout.tsx or page.tsx, on the server
await addFirstQueries([savedSelectionQuery()]);

// the component, in the browser
const { data } = useQuery(savedSelectionQuery());
```

The project layout already waits and sends what `addFirstQueries` asked for.

## Good to know

- Read a `streamed` query with `useQuery`, not with `useSuspenseQuery`.
- The server does not know what only the browser keeps, such as saved filters or the language. `markSavedViewScript` marks a listing that has saved filters, so it stays hidden until they are applied, and `LocalizedText` writes dates and numbers again in the user's language.
- A request with the header `x-obi-no-first-data` gets the page without first data. The walkthrough tool uses it to start like a new user.

## Files

| File | What it does |
| --- | --- |
| [first-data.ts](first-data.ts) | asks for the first queries and waits for them |
| [server.tsx](server.tsx) | the query client of a request, and `HydrateClient`, which sends its data |
| [hydrate-now.tsx](hydrate-now.tsx) | fills the browser's queries in the same render |
| [constants.ts](constants.ts) | the name of the header above |
| [views/listing/server.ts](../features/views/listing/server.ts) | asks for the first rows of a listing |
| [first-rows.ts](../features/data-grid/bindings/entitycore/first-rows.ts) | the query of those rows as the table makes it, for the server and for a link under the mouse |
