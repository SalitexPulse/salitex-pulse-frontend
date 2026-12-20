# Agent Prompt: Round 3 Dashboard Changes

Good. Now I have another set of changes for the dashboard. Complete the full workflow below, from start to finish, in this session. Read this whole file before you start.

## Access

- The key to enter the owner dashboard is: `258080`
- The backend is not available locally. Use `?demo` or the sample data to preview everything.

## Ground Rules (read carefully)

1. **Branch:** work only in `chgs-test-01`.
2. **Git:** do **NOT** commit and do **NOT** push anything to git or GitHub until I explicitly say so. Keep all changes local and uncommitted. When I do tell you to commit, do not add your name or a co-author anywhere.
3. **Big decisions:** do not make any large decision without asking me first. This includes:
   - adding or removing a dependency, or switching chart libraries
   - changing the architecture, routing, auth flow or data layer
   - deleting or heavily rewriting existing components
   - changing the design language (glass visuals, Salitex branding, dark/light behavior)

   For each such decision, give me 2 to 3 options with your recommendation and wait for my answer.
4. **Small decisions:** make them yourself and list them in the final summary.
5. **Ideas:** if you have other ideas that would improve the dashboard, tell me. Do not implement them on your own. Give each idea a short explanation (what, why, effort) and let me decide. Your ideas are valuable to me, so share them freely.
6. **Quality:** do your best. Take care over details, polish and consistency.
7. **Overlap with earlier work:** some items below (live on the website, fewer cards, collections table, hover text) may already be partly done in earlier rounds. If so, review the existing work and improve or finish it. Do not duplicate it.

## Changes

1. **"Live on the website": light purple gradient.** Instead of the dot representation, show a light purple gradient, and keep a clear legend explaining what the shades mean.
2. **Decrease the number of cards, especially in the ads section.** Propose which cards to merge, remove or combine, and show me the list before removing anything. Keep the information, but present it with fewer, stronger cards.
3. **Order funnel: glassmorphism.** Redesign the order funnel with a glassmorphism look (frosted translucent layers, soft blur, subtle borders and highlights), consistent with the existing glass visuals. Keep the data, labels and interactions intact, and keep it readable in both dark and light mode.
4. **Card text color: black.** Set the card text color to black. If black text becomes unreadable on dark backgrounds or dark-mode cards, tell me which cards are affected and ask me how to handle them (for example a lighter card surface in dark mode) before deciding.
5. **Collections: full table architecture.** Align the collections view with a full table architecture: proper columns, headers, consistent alignment (text left, numbers right), and structured row alignment. It must stay usable on mobile (for example horizontal scroll or a stacked layout; ask me if you need to choose).
6. **Hover text.** Optimize the hover text (tooltips) relative to the size of the card or element: smaller elements get compact tooltips, larger elements can show richer detail. Tooltips must never overflow the screen or the card, and should work with keyboard focus where possible.
7. **Pie chart: green slice cut off on the right.** In the pie chart, the green slice is being cut from the right-hand side. Find the root cause (SVG or container overflow, fixed width, margins, padding, label or legend positioning, etc.), fix it properly, and check it on mobile and desktop widths.

## Workflow

1. Start with a short plan: which files you will touch for each change.
2. Fix the bugs and global styling items first (items 7, 4, 6), then the visual changes (1, 3), then the structural ones (2, 5).
3. After each group, run `tsc --noEmit` and `vitest run`, and fix anything that breaks. Update or add tests where there are tests.
4. Use the preview (dev server and `?demo`) to check every change visually, on mobile and desktop widths, in dark and light mode.
5. Keep working until the whole workflow is complete. Stop and ask me only when a rule above requires it (a large decision, an ambiguity, or an idea you want my verdict on).

## Final Summary (when done)

Give me:
- what changed, per numbered item above
- files touched
- preview notes or screenshots
- small decisions you made on your own
- your extra ideas, each with what, why and effort, for me to choose from
- anything you were unsure about

Remember: nothing is committed or pushed until I say so.
