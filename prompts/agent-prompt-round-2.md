# Agent Prompt: Round 2 Dashboard Changes

Good. Now I have a larger set of changes for the dashboard. Complete the full workflow below, from start to finish, in this session. Read this whole file before you start.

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
7. **Overlap with earlier work:** some items below overlap with the previous round (tile infographics, collection pie chart). If that work already exists in the code, review it and improve or extend it. Do not duplicate it.

## Changes

### A. Sales page

1. **Monthly glance calendar.** The monthly glance must show the full 30-day window. Use a real calendar-style layout (a month grid) for the glance.
2. **Open calendar from the monthly card.** When the monthly card is clicked, open the calendar view.
3. **Optimize the sales tab cards.** Review every card in the sales tab. Tighten the layout, remove redundancy, and make each card faster to read.
4. **"Price against sold": connect the dots.** Connect the data points with a line so the relationship and trend are easy to follow. If the order of the points is ambiguous (by date, by price, etc.), ask me before choosing.

### B. Main dashboard

5. **"Where orders come from": clickable chart.** Make the chart elements clickable (for example, clicking a source opens a deeper layer with its details).
6. **"Where orders come from": remove the pink gradient.** Remove the pink gradient under the line so the remaining colors show clearly.
7. **"Live on the website": color gradient instead of dots.** Replace the dot representation with a color gradient, and add a clear legend explaining the colors.
8. **"Live on the website": clickable bars.** Make the bars clickable, opening a relevant deeper layer or filtered view.
9. **Replace less effective tiles with infographics.** First list for me the tiles that are plain number boxes or add little value, with a proposed replacement for each. After that, replace them with infographic-style visuals (mini charts, progress rings, comparison bars, trend arrows, icons with context).

### C. Ads section

10. **Decrease the number of cards, especially in the ads section.** Propose which cards to merge, remove or combine, and show me the list before removing anything. Keep the information, but present it with fewer, stronger cards.

### D. Collections

11. **Table architecture.** Align the collections view with a full table architecture: proper columns, headers, consistent alignment (text left, numbers right), and structured row alignment. It must stay usable on mobile (for example horizontal scroll or a stacked layout; ask me if you need to choose).
12. **Pie chart for collection share.** Use a pie chart for collection share. Clicking a slice opens an animated "cut-pie" modal (the slice pulls out of the pie) showing dynamic details for that collection (values, share, trend, top items, whatever the data supports).

### E. Navigation and global polish

13. **Inter-connected tabs (multilayered).** Make all the tabs on every page inter-connected, so a click on a metric, chart element or card on one tab can lead to the related view on another tab or to a deeper layer. Keep layers in URL search params so browser back works. Before building, send me a short map of the connections you plan (which element leads where) and wait for my approval, since this is a large change.
14. **Sidebar arrow.** Add a small arrow icon on the right side of "Salitex" in the sidebar. If its function is unclear (collapse, switch, open menu), ask me.
15. **Hover text.** Optimize the hover text (tooltips) relative to the size of the card or element: smaller elements get compact tooltips, larger elements can show richer detail. Tooltips must never overflow the screen or the card, and must work with keyboard focus where possible.

## Workflow

1. Start with a short plan: which files you will touch for each change.
2. Group the work sensibly (for example: global polish first, then sales, main dashboard, ads, collections, and the inter-connection work last so it can use the finished pieces).
3. After each group, run `tsc --noEmit` and `vitest run`, and fix anything that breaks. Update or add tests where there are tests.
4. Use the preview (dev server and `?demo`) to check every change visually, on mobile and desktop widths, in dark and light mode.
5. Keep working until the whole workflow is complete. Stop and ask me only when a rule above requires it (a large decision, a new dependency, an ambiguity, or an idea you want my verdict on).

## Final Summary (when done)

Give me:
- what changed, per numbered item above
- files touched
- preview notes or screenshots
- small decisions you made on your own
- your extra ideas, each with what, why and effort, for me to choose from
- anything you were unsure about

Remember: nothing is committed or pushed until I say so.
