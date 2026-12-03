# Strategy lab (the website)

A static Next.js site that shows every strategy the research has tested, and how the ones
that passed are doing in paper trading. Live at https://strategy-lab-five.vercel.app.

- **Data**: read at build time from the files the GitHub jobs commit:
  `research/journal/{alloc,rotation,options}/ledger.jsonl` and `exams.jsonl`,
  `research/journal/paper/*.json`, `research/journal/momentum/paper.json`,
  `research/paper/promoted.json`, and the daily notes (`research/journal/**/*.md`).
  See `src/lib/data.ts`. No database, no server.
- **Pages**: Overview, Paper trading, Index plans, Options, Stock momentum, Research journal,
  System health (live from GitHub's public API, in the browser), How it works.
  Each table row opens a full-details page.
- **Hosting**: Vercel project `strategy-lab`, root directory `dashboard-web`, connected to this
  GitHub repo (production branch `main`). Every push to main rebuilds it, including the daily
  research commits; `vercel.json`'s `ignoreCommand` skips pushes that change neither `research/`
  nor this folder.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # writes the static site to out/
```

To publish by hand anyway, run `vercel deploy --prod` from the repository root (`.vercelignore`
limits the upload to this folder and the research files).
