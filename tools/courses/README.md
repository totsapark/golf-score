# Course library import (Thailand)

Fills the app's course library (Firebase `courses/<cid>` + `coursegeo/<cid>`) so a group only has to search a course name to get par, stroke index, tees and hole positions.
Courses are done **nearest to Bangkok first**, then the surrounding provinces, outward until the whole country is covered.

| File | What it does |
|---|---|
| `queue.json` | every golf course in Thailand from OpenStreetMap, sorted by distance from Bangkok, with a status per course (`pending` / `done` / `skipped`) |
| `queue.py` | `next N`, `skip <id> "<reason>"`, `add <id> <name> <lat> <lng>`, `stats`, `build <osm.json>` |
| `import_scorecard.py` | scorecard-only upload from a Golfify or Hole19 page when no hole positions exist (queue status `partial`; Hole19 also gives the Thai name and hole lengths in metres, saved to `out/<cid>.card.json`) |
| `add_geo.py` | adds hole positions (points.json from any source below) to a scorecard-only course; `--fit-card` moves forward tees back to the card length |
| `osm_golf.py`, `osm_holes.py`, `osm_fairways.py` | OpenStreetMap golf features around a course; numbered `golf=hole` ways or numbered fairways → points.json |
| `order_holes.py` | tries to number unlabelled OSM fairways from card lengths (beam search). Unreliable on its own: only use when the result is checked hole by hole on a picture |
| `satgrid.py` | satellite picture with a lat/lng grid (+ OSM greens/fairways, + a points.json) for hand-mapping and checking |
| `fix_hole.py` | `show`/`put` for holes `--drop-bad` left out: picture of the area with the neighbouring holes, then write one hole into the map |
| `b18_crawl.py` | crawls 18Birdies' public nearby-clubs API into `b18_th.json` (every Thai club with id, name, location, URL); pass extra seed club ids to reach new regions |
| `b18_match.py` | `b18_match.py N` matches the next N pending courses to `b18_th.json` by distance + name, printing the 18Birdies URL for each |
| `import_course.py` | reads a course's public 18Birdies club page, builds tees/greens/pars/SI, checks it, uploads it, marks the queue |
| `preview.mjs` | screenshots the app's map tab for that course on satellite imagery (mock store, writes nothing) |
| `out/` | previews (not committed) |

## Daily run: 10 courses

```bash
cd tools/courses && python3 -I queue.py next 20
```

For each course, in order, until **10 are uploaded** (or the 20 are used up):

1. **Find the 18Birdies page.** First `python3 -I b18_match.py 20`: a match within ~300 m with a similar name is the page (check the name if they differ — clubs get renamed).
   If a region has no matches, find one club there with a web search and run `b18_crawl.py <its club id>` to add the region.
   Otherwise search manually: Search the web for `18birdies <course name>` (also try the English/Thai name, or the name without "Golf Club / Country Club"). The page looks like `https://18birdies.com/golf-courses/club/<uuid>/<slug>`.
   No page, or the page has no hole positions → `python3 -I queue.py skip <id> "not mapped on 18Birdies"`.
2. **Dry run:** `python3 -I import_course.py <id> <url> --dry`
   - `ERROR … km from the queued location` → wrong course; look for the right page or skip.
   - other `ERROR`s → look at the data; skip if it is broken.
   - `warn H…: map … vs card …` is normal for a few holes (the back tee is often not mapped).
3. **Look at it:** `cd ../../tests && node ../tools/courses/preview.mjs <cid> 1 9 18` and open the PNGs.
   Tee markers should sit on tee boxes and flags on greens. If the holes are clearly off the course → skip.
4. **Upload:** `python3 -I import_course.py <id> <url>` (marks the queue entry `done`).
   For clubs with several 18-hole combinations where only some fail (one nine has a bad hole), add `--partial` to upload the combinations that pass.
5. Closed courses, driving ranges, pitch-and-putt or duplicates in OSM → `skip` with the reason.
6. A course with no hole positions anywhere but a Golfify scorecard: `python3 tools/courses/import_scorecard.py <id> <golfify-url> --alias "<Thai name>"`
   uploads par/SI/tees only and marks it `partial` (it does not count toward the 10).
   A combination whose nine has no positions on 18Birdies is skipped automatically (noted in the queue); the others still upload.
   Options: `--only a,b` uploads only those combinations (suffixes as printed), `--cid`/`--name` rename; one club page that covers two queue entries → upload once, then set the other entry `done` with the same `cids`.
7. If one nine or a few holes have wrong positions on 18Birdies (the checks fail on single holes), `import_course.py ... --drop-bad`
   keeps the scorecard and leaves out only those holes' positions (queue status `partial`); players can set them in the app.
8. Hand-mapping (only when asked, for a `partial` course): the club's own website often has a course layout picture. Mark each hole's
   tee and green on it, find the same greens on satellite tiles (server.arcgisonline.com, zoom 18), fit a least-squares affine
   transform from picture to lat/lng on the greens (mean error should be under ~15 m), then set each tee along the hole line so the
   distance matches the scorecard. Check every tee is on land and every flag on a green before uploading (done this way: Rachakram).

9. Courses with no data on 18Birdies or Golfify: `import_scorecard.py <id> https://www.hole19golf.com/courses/<slug>` (the queue slug
   is the Hole19 slug). Then positions, most reliable first: OSM `golf=hole` ways (`osm_holes.py`) → numbered OSM fairways
   (`osm_fairways.py`, green end read off a `satgrid.py --osm` picture) → an official layout (step 8). Do not guess the hole numbers
   from satellite alone: wrong numbers give players wrong distances. Leave the course `partial`; the app's hole setup saves what a
   group places to the library (`saveCourseGeo`), so the first group there fills it in.
10. Holes `--drop-bad` left out: run `import_course.py <id> <url> --dry` (no `--drop-bad`) so `out/<cid>.json` holds the 18Birdies points,
   then `fix_hole.py show <cid> <hole>`. When the card yardage agrees with the map and the tee sits by the previous green and the green
   by the next tee, the points are right and only the par/straight-line check failed (often a dogleg): `fix_hole.py put ... --force`.
   Otherwise read the tee/green off the picture; if the green is on another hole's green, leave the hole for players.
11. Scorecard-only courses with a numbered layout (club website, back of the scorecard): read each hole's tee and green off satgrid
   pictures into a segs.json, then `route_holes.py <cid> segs.json points.json --club lat,lng` numbers them from the card and the
   walk from green to next tee. Upload (add_geo.py) only when the result matches the layout. Without a layout the numbering is not
   decided: on Legacy (13 of 18 holes read off the picture) the best and runner-up numberings differed on 15 holes, and numbering
   Wing 21's 18 OSM greens by card distance alone came out wrong. Leave those courses for players (saveCourseGeo).
12. Someone played the course with a GPS watch: `track_holes.py <cid> <round.fit> points.json --start 1` (and `--start 10`;
   the lower cost wins) numbers the tee and putting stops of the round by time order and the card lengths. Check the picture,
   then `add_geo.py <queue-id> points.json --fit-card --src "... + hole positions from a played round (GPS track)"`.
   For one missing hole, find the stops between the neighbouring holes and use `fix_hole.py put`.

At the end: `python3 -I queue.py stats`, then commit `tools/courses/queue.json` (message: `Course library: +N courses (…km from Bangkok)`) and push to `main`.

## Notes

- Courses with an OSM id are stored as `osm-way-<id>` / `osm-relation-<id>`: when a group picks one, the app also loads that course's OpenStreetMap shapes (greens, bunkers, water) and keeps the library's hole positions for holes OSM does not have.
- 27-hole clubs are stored as three 18-hole combinations (A-B, B-C, C-A), 36-hole clubs as two 18-hole courses.
- Stroke index is left out when the source's values are inconsistent; the app then works it out from the pars.
- Rebuild the queue from a fresh OSM export with `queue.py build <file>` (statuses are kept).
