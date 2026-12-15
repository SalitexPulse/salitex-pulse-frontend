# Agent Prompt: Dashboard Chart and Tile Improvements

Good. Branch and install are done and the app runs. Now I want you to complete the full workflow below, from start to finish, in this session.

## Access

- The key to enter the owner dashboard is: `258080`
- The backend is not available locally. Use `?demo` or the sample data so we can preview everything. If `?demo` still blocks on the login screen, tell me about this gap and propose the fix before changing auth behavior (demo mode should skip login and use `sample.json`).

## Ground Rules (read carefully)

1. **Branch:** work only in `chgs-test-01`.
2. **Git:** do **NOT** commit and do **NOT** push anything to git or GitHub until I explicitly say so. Keep all changes local and uncommitted. When I do tell you to commit, do not add your name or a co-author anywhere.
3. **Big decisions:** do not make any large decision without asking me first. This includes:
   - adding or removing a dependency or switching chart libraries
   - changing the architecture, routing, auth flow or data layer
   - deleting or heavily rewriting existing components
   - changing the design language (glass visuals, Salitex branding, dark/light behavior)
   
   For each such decision, give me 2 to 3 options with your recommendation and wait for my answer.
4. **Small decisions:** make them yourself and note them in the final summary.
5. **Ideas:** if you have other ideas that would improve the dashboard, tell me. Do not just implement them. Give each idea a short explanation (what, why, effort) and let me decide. Your ideas are valuable to me, so share them freely.
6. **Quality:** do your best. Take care over details, polish and consistency.

## Tasks

### 1. Today's sales: bar graph to line graph
Find the chart that shows today's sales reading and convert it from a bar chart to a line chart. Keep the same data, tooltips and labels. Use smooth curves, a subtle gradient fill under the line, and clearly highlight the latest point.

### 2. Collection view: add a pie chart
Add a pie (preferably donut) chart to the collection view showing the breakdown of collections. Include a legend, percentages, and a readable center label with the total. It must work on mobile and desktop.

### 3. Main dashboard: change the online sales visualization
Replace the current online sales visual with a more insightful one (for example a sparkline with a trend delta, a stacked area chart by channel, or a radial/progress chart, whichever fits the data best). Briefly explain why you chose it.

### 4. Replace less effective tiles with infographics
Review all dashboard tiles. **First list for me** the ones that are plain number boxes or add little value, with your proposed replacement for each. After that, replace them with infographic-style visuals (mini charts, progress rings, comparison bars, trend arrows, icons with context). Keep the information, but make it faster to read at a glance.

### 5. Fix the cut-off green bar in the sales sidebar
The green bar showing "11-01 to today" is clipped. Find the root cause (overflow, fixed width, padding, container clipping, etc.) and fix it properly. Then improve how it feels: smooth animated fill, rounded ends, a clear date range label, and good behavior on small screens.

### 6. Research and implement higher-quality graphs
Research the best chart approach for this stack (React 19, Vite, Tailwind v4, Recharts is currently installed). Compare improving the current Recharts setup against alternatives such as visx, Nivo, ECharts or Tremor. Give me a short comparison and your recommendation **before adding any new dependency**, and wait for my decision. Then implement the improvements:
- consistent theme and colors
- smooth animations
- polished tooltips
- responsive sizing
- accessibility (labels, contrast, keyboard focus where possible)

## Workflow

1. Start with a short plan: which files you will touch for each task.
2. Do tasks 1 to 5 first, then task 6, so the new chart approach can be applied consistently.
3. After each task, run `tsc --noEmit` and `vitest run`, and fix anything that breaks. Update or add tests where charts have tests.
4. Use the preview (dev server and `?demo`) to check every change visually, on both mobile and desktop widths, and in dark and light mode.
5. Keep working until the whole workflow above is complete. Stop and ask me only when a rule above requires it (a large decision, a new dependency, or an idea you want my verdict on).

## Final Summary (when done)

Give me:
- what changed per task
- files touched
- preview notes or screenshots
- decisions you made on your own
- your extra ideas, each with what, why and effort, for me to choose from
- anything you were unsure about

Remember: nothing is committed or pushed until I say so.
