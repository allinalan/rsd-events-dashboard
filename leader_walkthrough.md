# Rep Dashboard — Leader Walkthrough

**For:** RSD Events Team leadership (7 of us)
**Status:** Soft launch · v1.0
**Goal of this doc:** Give you enough context to navigate the dashboard, understand the math, and bring sharp feedback to the leadership meeting.

---

## What this is

A single-page dashboard that shows each rep on the events team how their numbers compare year-over-year, where they rank, and where their biggest growth opportunity is. **Updates 3× per year** after each campaign closes. No login, no app — just a URL that loads in any browser.

Think of it less like a report and more like a coaching mirror — the rep opens it, sees themselves vs the team, sees where they're winning, sees the one place that would move their book the most.

---

## Everyone's own link (2026-10-18)

Every core-team rep has a link of their own: the dashboard address plus their name, like
`allinalan.github.io/rsd-events-dashboard/matt-foss`. It opens straight to their Rep View, with no tabs and no
name picker, and points back to the team page at the bottom. Typing just a first name works when only one rep has
it (`/luke`); anything else shows the list of names to tap. After the first visit, Add to Home Screen puts it on
their phone as an icon with their name. The links are a convenience, not a lock: anyone can open anyone's page.

---

## How to navigate

**Four top-level tabs** (restructured 2026-09-24; Products added 2026-10-10):

1. **Total** — how the season is doing, laid out like the Event Analyzer overview. Pick the **Season** and who to **Compare to**; the **Same point** switch compares earlier years through the same campaign (on) or their full year (off). A year that doesn't have those months on file steps aside while it is on, and the line under the controls says so; the **Show** buttons add or drop years. One headline line, three cards (Total CPO · Event CPO · Average order, each with a row per earlier year), the **Rep Leaderboard** (every core-team rep, the years side by side, change vs the comparison year; filter by Total CPO / Event CPO / Non-Event CPO / Avg Order or any event category; sort by highest or biggest growth), a **CPO by Campaign** chart and the category table.
2. **Campaigns** — pick a year and tap a campaign card (C1 Jan–Apr, C2 May–Aug, C3 Sep–Dec). **Year over Year** shows that campaign in 2024, 2025 and 2026 side by side with the change; the category mix follows the campaign you tapped; the **leaderboard** has its own C1 / C2 / C3 / **Full year** buttons (the year ranking lives here).
3. **Products** — the home office's product report: nine lines (Ultimate, Signature, Homemaker+8 and Galley+6 sets; Upgrades = Ultimate + Signature blocks; Flatware; Cookware; Business Gifts; Realtor Gifts) for 2024, 2025 and 2026 year to date. A card per line with the three years side by side, then a rep leaderboard you can point at any line: for units and for CPO it shows the year, the Compare to year and the change between them, with orders alongside; tapping Units, CPO or Orders at the top sorts by it, largest first. **Show** switches between each line's headline number (units for sets, flatware and cookware; CPO for upgrades and the gift channels), Units, CPO and Orders. **Compare to** is the year before unless you pick another. On the cards, 2026 (year to date as of the report) reads as a share of the other year's full total ("59% of 2025"). The leaderboard shows the change instead: +/− for units, % change for CPO. Until the year closes that is a year to date against a full year, so most lines read negative. The lines are never added together: Business and Realtor Gifts are channels and can include items counted in the other lines.
4. **Rep View** — pick any rep, then **Year total** or **By campaign** at the top. Tapping a name on either leaderboard opens that rep in the same scope. Rebuilt 2026-10-18 and again 2026-11-02 so it reads as a story, in five chapters, each opening with one plain sentence. **Now**: always this year (one big number, the change against this time last year, one sentence, and Team rank · On pace for · Best campaign). **How I got here**: C1, C2, C3 and the year side by side for every year (Total CPO, Event CPO or orders), plus the trend. **What's behind it**: where the sales came from, orders and shifts, products, with one **Showing** dropdown to look at another year or campaign. **What's next**: this year's pace and the coach's read. **My 2027 plan** starts empty: the rep types a goal, their shows stay what they were last time, and the page shows what each campaign then needs from outside the booth, in dollars and about how many orders; no suggestion or comparison anywhere; the plan stays on their own phone. Every section is open on this page and folded on a rep's own link, where a jump bar (Now · Campaigns · Why · Next · Plan) stays at the top. Under the rep's name sits their personal link with a **Copy link** button. Further down the page, **Product Mix** shows that rep's nine lines with units and CPO side by side, for the **Year** and **Compare to** year you pick (the latest year against the year before by default), each followed by the Compare to year and the change (+/− units, % change in CPO), with their best growth line called out.

**How years compare:** a closed year against the year before. The year in progress: event numbers against last year at the same point (2026 C1–C2 vs 2025 C1–C2); Total CPO as a share of last year's full year ("70% of 2025"), because 2025 C2 has no Total Sales workbook for a same-point figure.

**Leaderboard** has two controls:
- **Metric** — what you're ranking by (Total CPO, per-bucket CPO, shift productivity, per-bucket avg order, etc.). Total ranks by Total CPO; Campaigns by Event CPO, which exists for every campaign.
- **Sort** — *By value* (largest absolute number) or *By biggest growth* (same campaign last year, or last year at the same point). The growth sort surfaces the climbers — not the same people as the value-sort top 10. It is off where the only comparison is a share of last year.

---

## The math behind what you're seeing

### Bucket taxonomy (7 buckets)

Two prominent cards on top: **Total Event CPO** and **Non-Event CPO** (SC's / Marketing). The 6 sub-categories below add up to Total Event CPO:

- Event (Traditional)
- Service Event
- Industry Event
- Realtor
- Mall
- Federal

Non-Event CPO is **derived** as Total Sales − Total Event Sales for each campaign. It captures everything outside the booth: service calls, marketing, in-home customers, etc.

### Team averages

> Since 2026-09-09 the page carries only the 21-rep core team, so team averages are core-team averages (the paragraph below describes the earlier division-wide setting).

Why: comparing only against active eventers would inflate the averages (we're all already strong relative to the broader division). Using the full universe gives more honest context. The leaderboard *display*, by contrast, only shows the 21 Master List reps — you won't see in-home-only reps in the rankings.

### Pacing multiplier

Each rep's projected 2026 = their C1 2026 Total Sales × a personalized multiplier. The multiplier is **1 / (their historical C1 share of full year)**.

Empirically: team-wide C1 represents **31.9% of the full year** (based on 2024 + 2025) — meaning fall (C2+C3) is slightly heavier than spring. Team-average multiplier: **×3.14**.

**Per-rep multiplier logic:**
- Need 2 years of complete C1+FY history → use personal multiplier
- Less than 2 years → fall back to team average (×3.14)
- Multiplier capped to range **×2.0 to ×4.5** — prevents extreme projections from noisy data or unusual seasonality (Sarah Krick's history said ×6.58; that's not realistic for her DM role this year)

The basis label on the pacing strip tells you exactly which path was used for each rep.

### Opportunity engine

The "Biggest Area of Opportunity" callout in the Performance Summary evaluates four types of improvement per rep:

1. **Lift avg order in [bucket]** — only buckets where rep has 16+ orders (avoid 1-order outliers)
2. **Increase orders per shift** — booth efficiency angle
3. **Lift combined shift average** — overall productivity (combines #1 + #2)
4. **Grow Non-Event sales** — peer gap in what they do outside events

For each, uplift = **Gap × Volume** = the dollar impact if they matched Master List peer average.

**Then a filter:** the opportunity must be at least **5% of their current C1 book** (or $2K minimum, whichever is bigger). This prevents "$2K uplift on a $320K book" from being surfaced as the "biggest" opportunity — that's a rounding error, not a needle mover.

**Top performers correctly get no opportunity callout** (Adam Conroy, Matt Foss, etc.) — the system doesn't manufacture one if nothing crosses the meaningful threshold. That's an honest signal that they're at peer level everywhere.

---

## Known em-dash situations (so you're not surprised)

When something renders as `—` instead of a number, it's intentional. There are 5 cases:

| Rep(s) | What's em-dash | Why |
|---|---|---|
| **Jeremy Katen, Rob Lord, Roman Earhart** | Total CPO and Non-Event CPO for 2026 so far and for any C2 or C3; order counts and average order everywhere | Their Total Sales comes as an individual report from the home office. C1 2024–2026 and the full years 2024 and 2025 are loaded (CPO only, no order counts); C2 2026 is still pending. Until it arrives they are left out of the team's Total CPO, Non-Event and average order, so every year adds up the same reps. Their own pages and the leaderboards show what is on file. Since 2026-11-09 their own page shows a 2026 Total from VectorConnect's CSP standings (read monthly, its week named on the page), and outside the booth as that Total minus their event sales on file; the leaderboard shows it unranked, and it never enters a team total, ranking or team average. Craig Coker's page does the same, since there is no C1 2026 Total for him. |
| **Sarah Krick** | 2026 Shifts breakdown | She's a District Manager now — no booth shifts in 2026 by design. |
| **Kendall Gooch** | All 2024 + 2025 data | New rep, only became active in 2026. |
| **Matthew Aragon** | 2024 C1 data | Contract date 2024-06-14 — wasn't a rep yet during C1 2024. |
| **Everyone** | Total CPO and Non-Event CPO for 2024 C2/C3 and 2025 C2/C3 | No Total Sales workbook exists for those campaigns. Event sales are complete for every campaign; full-year Total Sales for 2024 and 2025 is there, so the Total page is complete for those years. |

In all cases, em-dash means "no data captured," NOT "$0." (Zero would imply effort with no result; em-dash signals the metric isn't applicable or available yet.)

---

## What's still coming (v1.1)

- **Product report refresh** — the Products tab and each rep's Product Mix block run on the report of Sep 28, 2026 (20 reps; Cameron Couts was not on the request). The next report can add him and move 2026 forward.
- **Service-Call-per-Event metric** — annual attribution % showing how much of each rep's book comes from event-generated service calls
- **Jeremy / Rob / Roman** — C1 and full-year Total Sales loaded 2026-10-10; C2 2026 and order counts still to come from the home office

---

## Feedback I'd love at the next meeting

For each leader, having looked at the dashboard for a week or so before we meet, come prepared with:

1. **Does your own Performance Summary feel accurate?** Strengths, watches, and especially the opportunity callout — does it land?
2. **Does your pacing projection look like where you'll actually land?** If you're already mid-year and the projection feels way off, flag it.
3. **Anything you'd ignore on the dashboard?** If something doesn't earn its space, I'd rather cut it than ship dead pixels.
4. **Anything missing you keep wanting?** What did you wish you could see that's not there?
5. **Numbers that look wrong.** If a bucket figure or pacing multiplier feels off vs your memory, flag it — could be a data quirk we should patch.

Bring screenshots when useful. The goal of the leadership round is to debug v1 against real-world use before we widen to the rest of the team.

---

## Disclaimers

- This is **mid-campaign data** for 2026, full-year for 2024/2025. Some bucket comparisons mix scopes — labeled where it matters.
- **Numbers can move** as you submit campaigns through the year. The dashboard refreshes from a single source file (data.js) that gets re-run with each campaign close.
- **Privacy is intentionally zero** — everyone on the team sees everyone's numbers. This matches how we already operate; if anyone has concerns, surface them.

---

*Drafted ahead of leadership meeting · soft-launch v1.0*
