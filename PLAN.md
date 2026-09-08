# activitypub-visualization → 2.0.0 (React 19)

> **To run this plan:** from `~/projects/activitypub-visualization`, start `claude` and say:
> **"Read PLAN.md and follow it."**
> It is written to be executed cold — no prior conversation needed. Work through the phases in
> order and tick the checklist at the bottom as you go, committing the updated checklist with
> each phase so a fresh session can pick up exactly where the last one stopped.

## Context

This library renders ActivityPub activity logs. It has two consumers:

1. **`~/projects/blog`** — a Hugo site. No npm; it serves a committed, self-contained bundle from
   `static/activitypub-visualization-blog.{js,css}` (last built Aug 2023). Six posts load it; four
   call the `activity-log` shortcode, which invokes the global
   `ActivityPubVisualization.showActivityLog(logs, elt)`.
2. **`~/playground/mastodon`** — the ActivityPub Academy Mastodon fork, which imports the npm
   package. That fork is being upgraded from Mastodon 4.1.18 to 4.7.1, which ships **React 19.2.8**.

This library is currently pinned to **React 16** (`peerDependencies: react@^16.14.0`), so it blocks
the Mastodon upgrade. Published version is **1.5.1**. Source is ~1,234 LOC across `src/`.

**Goal:** publish **2.0.0**, React 19-compatible, with the blog re-verified against it.

The Mastodon upgrade plan treats this as a completed prerequisite and expects:

- `activitypub-visualization@2.0.0` on npm, peer deps `react@^19` / `react-dom@^19`
- React and ReactDOM as webpack **`externals`** in the library build
- the exported surface unchanged: `ActivityPubVisualization`, `ActivityPubExplorer`,
  `ActivityWorkshop`, `WebFingerForge`

## The four things that actually need to change

Everything else is incidental. Confirm each before assuming a wider rewrite is needed.

**1. React is bundled into the library build — this is a real bug, not just cleanliness.**
`webpack.config.js` declares no `externals`, so React ends up *inside*
`dist/activitypub-visualization.js` even though `package.json` lists it as a `peerDependency`.
Today that survives because the components are React 16 classes. Under React 19, Mastodon's React
and this bundled React become two instances sharing a hook boundary — the classic
**"Invalid hook call"**. Add:

```js
externals: {
  react: { root: 'React', commonjs2: 'react', commonjs: 'react', amd: 'react' },
  'react-dom': { root: 'ReactDOM', commonjs2: 'react-dom', commonjs: 'react-dom', amd: 'react-dom' },
},
```

to **`webpack.config.js` only**. Do **not** add it to `webpack.config.blog.js` — the blog bundle
has no other React source and must stay self-contained.

**2. `react-codemirror2` is dead and React 16-only.** Imported as `{ Controlled as CodeMirror }` in
exactly two files: `src/web-finger-forge.tsx` and `src/activity-workshop.tsx`. Replace with
CodeMirror 6 via `@uiw/react-codemirror` (+ `@codemirror/lang-json`). Drop the `codemirror` 5 and
`react-codemirror2` dependencies, and `src/codemirror.css` if it becomes unused. Both usages are
controlled JSON editors — `value` + an onChange — so the surface to preserve is small.

**3. `ReactDOM.render` → `createRoot`.** Two call sites, both **entry points, not library exports**:
`src/blog.tsx` (`showActivityLog`) and `src/playground/index.tsx`. The exported components in
`src/index.tsx` are untouched by this.

**4. TypeScript / build modernization.** `tsconfig.json` has `"jsx": "react"` (classic runtime) and
`"target": "es5"`. Move to `"jsx": "react-jsx"` and a modern target (`es2020`). Bump TypeScript
4.5 → 5.x, `@types/react` and `@types/react-dom` 17 → 19, and `react`/`react-dom` devDeps to 19.
Webpack 5 itself is fine; `ts-loader` 8 will likely need bumping alongside TypeScript.

## Phase 1 — Playground (fastest inner loop)

`src/playground/` is a local harness covering all four components (`log`, `explorer`, `workshop`,
`forge`, `colors`), served by `yarn start` (`webpack-dev-server --config webpack.config.dev.js`).
Use it as the primary loop — it is far faster than rebuilding the blog.

1. Update dependencies (item 4 above) and `yarn install`.
2. Apply the `createRoot` change in `src/playground/index.tsx`.
3. `yarn start`, then exercise each route in turn. **Watch the browser console for React 19
   warnings**, not just for a rendered page — legacy lifecycle and ref warnings are how React 16-era
   code fails softly here.
4. Apply the CodeMirror 6 replacement and re-check the workshop and forge routes, which are the two
   that use it.

Note `src/playground/index.tsx` uses `react-router-dom` v6 (`createBrowserRouter`), which is already
React 19-compatible — no router work expected.

Tailwind 3 (`tailwind.config.js`, `postcss.config.js`, `src/input.css`) is orthogonal to the React
upgrade. Leave it alone unless the build breaks.

## Phase 2 — Blog (real-world verification)

The blog is the best end-to-end test available before touching Mastodon: its bundle carries its own
React, so it exercises the React 19 port in complete isolation.

1. Apply the `createRoot` change in `src/blog.tsx`.
2. `yarn build-blog` → produces `dist/activitypub-visualization-blog.{js,css}`.
3. Copy both into `~/projects/blog/static/`, replacing the Aug 2023 files.
4. `cd ~/projects/blog && hugo server`, then check the four posts that use the `activity-log`
   shortcode:
   - `understanding-activitypub`
   - `understanding-activitypub-part-3-the-state-of-mastodon`
   - `understanding-activitypub-part-4-threads`
   - `understanding-activitypub-part-5-json-ld-basics`
   - `understanding-activitypub-part-6-more-on-json-ld`

   (Six posts load the bundle; confirm which render an actual log — the shortcode is what matters.)
5. Verify in both light and dark — `src/blog.tsx` hardcodes a `dark:bg-[#191b22]` container.
6. Check the browser console is clean.

Commit the two rebuilt files to the blog repo as a separate commit there, so the blog change is
revertible independently of the library.

## Phase 3 — Publish 2.0.0

1. `yarn build` (library) and confirm React is **no longer** in the output:
   `grep -c "react.development\|__SECRET_INTERNALS" dist/activitypub-visualization.js` should not
   find a bundled React. Compare the bundle size against the 1.5.1 build — it should drop sharply.
2. `package.json`: version `2.0.0`, `peerDependencies` → `react@^19.0.0`, `react-dom@^19.0.0`.
3. Confirm `dist/src/activitypub-visualization.d.ts` still generates (the `types` field points at
   it, and the `declaration` flag interacts with the tsconfig changes).
4. `npm publish`. Note `prepublish` runs `npm run build` — verify it still fires under the current
   npm, since `prepublish` is deprecated in favour of `prepublishOnly`; consider renaming it.
5. Tag the release in git.

**2.0.0, not 1.6.0** — the peer dependency change is breaking. The blog stays on the committed
bundle either way, so nothing else consumes 1.5.1.

## Verification

- Playground: all five routes render, console clean.
- Blog: the four shortcode posts render logs correctly, light and dark, console clean.
- Library build: React absent from `dist/`, bundle noticeably smaller, `.d.ts` present.
- `npm view activitypub-visualization` shows 2.0.0 with React 19 peer deps.

## Risks

- **CodeMirror 5 → 6 is an API rewrite, not a version bump.** It is the largest single piece of work
  here and touches the two interactive teaching components. If it proves deep, note that the React
  19 port and the CodeMirror replacement are separable: the visualization component (which the blog
  uses) does not depend on CodeMirror at all, so Phases 1–2 can be completed and verified without
  it.
- **Styling regressions from CodeMirror 6**, which structures its DOM differently. `src/codemirror.css`
  and any Tailwind rules targeting CodeMirror's classes will need review.
- **The blog's bundle is committed, not built in CI.** If it is not rebuilt and copied, the blog
  silently keeps serving the 2023 build — no error, just stale behaviour.

## Checklist

Commit this section as you go.

- [x] Phase 1 — deps bumped, `createRoot` in playground, all routes clean under React 19
- [x] Phase 1 — CodeMirror 6 replacing `react-codemirror2` in workshop + forge
- [x] Phase 2 — `createRoot` in `src/blog.tsx`, `yarn build-blog`
- [x] Phase 2 — bundle copied to `~/projects/blog/static/`, four posts verified light + dark
- [x] Phase 3 — `externals` added to `webpack.config.js`, React confirmed absent from `dist/`
- [x] Phase 3 — version 2.0.0, peer deps → React 19
- [ ] Phase 3 — published to npm + tagged (blocked: `npm whoami` returns 401, needs `npm login`)
