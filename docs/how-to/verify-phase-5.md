# Verify phase 5 by hand

Phase 5 added the Site: a project gets its land from a KML or KMZ file. The file opens as a draft on a map over satellite imagery, exactly as uploaded. The engineer marks plots and obstacles, fixes what needs fixing and confirms the draft, which makes a site revision. A corrected file, or a change to a name or an obstacle's facts, makes the next revision, and a corrected plot keeps its ID ([ADR 038](../adr/038-site-import-takes-kml-and-kmz-first.md) to [ADR 042](../adr/042-site-map-over-esri-imagery.md), the model in [docs/domain/site](../domain/site/README.md)). This walkthrough shows each part running on your machine in about 25 minutes. Each step gives the command or address and what you should see; the values come from a run on 18 Dec 2026.

## Before you start

- Phase 4's walkthrough works on this machine ([verify-phase-4.md](verify-phase-4.md)): the land files go to object storage the same way.
- `.env` has `NEXT_PUBLIC_ESRI_API_KEY`, the key for the satellite imagery. Without it, the shapes show on a plain ground and every other step works.
- You can sign in as the tenant test user, `claude+clerk_test@example.com`, code `424242` ([sign-in-as-the-test-user.md](sign-in-as-the-test-user.md)).
- The files come from `fixtures/public/kml/`. The [fixtures README](../../fixtures/README.md) says what each synthetic file holds.

## 1. Start everything

```bash
make dev
```

Wait for `Started SolarLayoutApplicationKt` and `Ready`. Flyway applies `V8__site` and `V9__site_other_reason` on the first start: the site, its revisions, plots and obstacles, the site import and its draft shapes, and the default setback table as seed data.

## 2. Signed out, the API refuses

```bash
curl -i http://localhost:8080/v1/sites/uploads/limits
```

`401` with `"type":"urn:solarlayout:problem:authentication-required"`.

## 3. A project with no site

Sign in and create a project named `Budharmora`. The new project opens. Its **Site** section says **No site yet**, 1 line on what a site is, and a drop zone for a **KML or KMZ land file, up to 25 MB**. The limit is the setting `solarlayout.site.land-file-max-size` in `application.yaml` (Q52).

## 4. An unreadable file is refused

Drop `synthetic-external-entity.kml` on the drop zone. The section says **This KML file holds a document type declaration**, then why it is refused and what to do: export the file again without it. No draft is made. The voice linter passes every such message (step 15).

## 5. Import a file

Drop `Budharmora.kmz`. The review opens on its own page, full window: **Budharmora.kmz · 16 shapes**, 8 parcels and 8 label points in the folder **Budharmora Land**, all **Not marked**. With the key set, the 8 parcels sit on the field boundaries in the imagery, near Budharmora in Gujarat, and the attribution **Powered by Esri** shows at the foot of the map.

Press **Confirm import** now. It refuses: **Resolve 1 thing before you confirm**, **No plot marked yet**, with the count of shapes left out if you confirm.

## 6. Mark the plots and confirm

In the list, select the parcel `31/1`, then Shift-select the parcel `30`: **8 shapes selected**. In the details, press **Plot**. The summary shows **8 plots**, **8 not marked** and **Nothing stops the confirmation**.

Press **Confirm import**. The project page opens and says **The site is ready**, saved as revision 1. Press **Open site**: **Budharmora · revision 1 · 24.4 ha**.

| Value                  | Shown                                        |
| ---------------------- | -------------------------------------------- |
| Site area              | 24.4 ha, shared land counted once            |
| The plots added up     | 24.6 ha                                      |
| Outer edge             | 2,491 m                                      |
| Plots                  | 8, from `31/1` at 4.8 ha to `31/2` at 1.2 ha |
| Buildable-area preview | 23.2 ha with the default setbacks            |

The preview shows on the map at **Show the buildable-area preview on the map**. It is worked out on each read and never stored (Q5).

## 7. What the import wrote

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select number, round(area_m2) area_m2, round(perimeter_m) perimeter_m, time_zone, round(st_x(centroid)::numeric,5) lon, round(st_y(centroid)::numeric,5) lat, file_name, file_size_bytes, coordinate_system from site_revision" -c "select action, count(*) from audit_log where action like '"'"'site%'"'"' group by 1 order by 1"'
```

- `site_revision`: `1 | 244250 | 2491 | Asia/Kolkata | 70.19744 | 23.34754 | Budharmora.kmz | 3224 | WGS 84`. Area and perimeter are worked out once, on a plane centred on the site (ADR 041). The time zone comes from the centroid.
- `audit_log`: `site-import.started`, `site-import.shapes-marked` and `site-import.confirmed`, and later in this walkthrough `site-import.defect-resolved`, `site-import.repair-undone`, `site-import.points-joined` and `site-import.match-confirmed`.

## 8. An open boundary

In a new project, import `synthetic-open-boundary.kml`: 2 lines, **Plot with a gap of 40 m** and **Plot with a gap of 150 m**. A line is checked for a gap only once it is marked as a plot (N3).

Select **Plot with a gap of 150 m** and press **Plot**. **Problems** says **The boundary is open.** Its ends are 150 m apart, more than the 100 m that closes by itself. Hover **Close with a straight line**: the map draws the closing line, labelled **150 m, closes as a straight line**. Press it. The plot gets its area, 12.0 ha, and the panel says **Repaired: a 150 m gap was closed.** with **Undo repair**. Marking the 40 m line as a plot closes it by itself, as a repair that can be undone.

## 9. A boundary that crosses itself

In a new project, import `synthetic-crossing.kml` and select **Plot 1**. **Problems** says **The boundary crosses itself.** The loop is 100 m², more than the 1 m² removed by itself. It offers **Keep part A · 12.0 ha**, the larger part, chosen first, and **Keep part B · 100 m²**.

- Choose part B: the map labels it as kept and draws the other part as dropped.
- Choose part A again and press **Keep part A**. The panel says **Repaired: 1 part of the boundary was kept.** Press **Undo repair**: the choice of parts comes back.
- Press **Plot**, then **Confirm import**. It refuses: **Resolve 1 thing before you confirm**, **1 open defect**. An open defect in a used shape stops the confirmation.

## 10. Points walked around a plot

In a new project, import `synthetic-walked-points.kml`: 12 corner points and 1 plot joined from them in file order. Select the plot. **Problems** says **Check this plot.** It joins Corner 1 to Corner 12 in file order, and closes from Corner 12 back to Corner 1 (190 m), with **Accept as plot**, **Change points** and **Leave the points out**.

Press **Change points**. The joined plot is left out and its 12 points are selected, with **Join into a plot** in the selection bar. Press it: a new **Plot 1** is joined from the points.

## 11. A corrected file

In a new project, import `synthetic-corrected-before.kml`. Mark **Plot 1** and **Plot 2** as plots. Mark **TL** as an obstacle, with the type **Transmission line** and a voltage of 220 kV. Confirm: revision 1.

On the site page, open **Change site**, press **Replace with a new file** and drop `synthetic-corrected-after.kml`. **Plot 1** is identical and starts marked as before. **Plot 2** and **TL** show **Match to answer**.

Select **TL**: **Proposed: TL, corrected.** It lies within 5 m of the current TL, as the file moves it about 5 m east. Press **Choose another**: the tag on **TL** says **TL · 5 m**, and on each plot **an area, and TL is a line**. Press **Cancel**, then **Confirm match**: TL is marked as an obstacle, with its type and voltage kept.

Select **Plot 2**: **Proposed: Plot 2, corrected.** It overlaps the current Plot 2 by 93%.

Press **Choose another**. The map's status chip says **Choose the shape that replaces Plot 2**, with **Cancel**. The current Plot 2 shows dash-dot, labelled **Plot 2 now**. Each row in the list carries its tag after the name: **Plot 2 · 93%** for the candidate, and **Plot 1 · shares no land with Plot 2** and **TL · shares no land with Plot 2** for the others. The tag repeats the name, as the map needs it (library finding 15). Pick **Plot 2** in the list: it is marked as a plot, matched.

Confirm the import. The **Revisions** tab lists **Revision 2**, **Current**, with `synthetic-corrected-after.kml`, and **Revision 1** with `synthetic-corrected-before.kml`, each with its date, who added it, and a button to download the original file.

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select p.revision, p.name, p.id, round(p.area_m2) area_m2 from site_plot p join site_revision r on r.site_id = p.site_id and r.number = p.revision where r.file_name like '"'"'synthetic-corrected%'"'"' order by p.name, p.revision"'
```

Each plot has the same ID in both revisions. Plot 2's area changes from `119999` to `111999` m²: the corrected plot keeps its ID. Revision 1 is unchanged.

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select revision, id, obstacle_kind, line_voltage_v, round(ST_X(ST_StartPoint(shape))::numeric, 8) lon from site_obstacle where name = '"'"'TL'"'"' order by site_id, revision"'
```

TL has the same ID, `TRANSMISSION_LINE` and a voltage of `220000` V in both revisions. Its start moves from `75.00594353` to `75.00599306`.

### Edit the site without a file

On the site page, open **Transmission lines** under **Obstacles** and select **TL**. Its record takes the lists' place, with **Edit names and facts** and **Remove obstacle**. Press **Remove obstacle**. **Edit site** opens, with the message **TL removed. Save the change, or bring it back.** on the map, where TL is dotted. The panel lists TL under **Removed**, and the 2 plots under **On the site**. The foot says **1 change not saved**.

- Press **Bring back**: TL is on the site again, with its type and voltage, and **Save as revision 3** is off, as nothing is changed.
- Select **TL** in the list, give it another name and press Enter. The foot says **1 change not saved**, and **Undo** in the bar takes the name back.
- Remove TL again and press **Save as revision 3**. The site page opens and says **Saved as revision 3**, **1 obstacle removed**. The **Revisions** tab lists revision 3, **Edited from revision 2**.

### 1 change in progress

On the site page, open **Change site** and press **Edit names and facts**, then go back with the arrow in the bar. The project page says **Site change not saved**, with the revision it started from and the date, and its 1 action is **Continue**. **Change site** offers only **Remove site** ([ADR 043](../adr/043-one-change-in-progress-per-project.md)). Press **Continue**, then **More** and **Discard changes**, and agree: the project page opens, and **Change site** offers all 3 changes again.

### Remove the site

Import `synthetic-corrected-after.kml` again and leave its review with **Back**. On the project page, open **Change site** and press **Remove site**. The question says how many revisions stay in the record, and that the import in review, `synthetic-corrected-after.kml`, is discarded. Press **Remove site**: a message says **Site removed**, and the project page has **Add the site** again. The site, its revisions and its imports stay in the database, with the site `REMOVED` ([ADR 049](../adr/049-a-site-can-be-removed.md)). A new import makes a new site, at revision 1.

### A match moved from another plot

In a new project, import `synthetic-moved-match-before.kml`: 2 plots that share half their land. Mark both as plots and confirm. Then import `synthetic-moved-match-after.kml`. **Plot 1** is identical and starts matched; **Plot 2** shows **Match to answer**, with 95%.

Select **Plot 2** and press **Choose another**. Plot 1's row says **Plot 1 · 50% · matched to Plot 1**: choosing it moves its match. Pick it. The shape that was Plot 1 becomes **Plot 2**, and the other shape is not marked. **Nothing stops the confirmation**.

Above the map, switch **Use** to **Changes**. The legend says **Corrected 1** and **Removed 1**: Plot 1 has no shape now, and confirming would remove it. Its outline lies under Plot 2's, so the map shows Plot 2's label over it. The legend also counts the shape not marked as **Unchanged** (library finding 17).

Press **Confirm import**. The dialog says **Confirming removes 1 plot or obstacle of the current revision**, as the import's readiness counts it (Q55). Good to know does not list it yet (library finding 18). Press **Cancel**, then discard the import.

## 12. On a phone

Narrow the window to 360 px. The review and the site page keep the map on top, with the shapes and details in a sheet below it. Nothing scrolls sideways.

## 13. The exit check

The exit check: fixture files land in the right place on the map; an unreadable file is rejected with a voice-compliant message; an open defect in a used shape stops the confirmation.

- **The right place:** step 5 shows Budharmora's parcels on its fields. `KmlLandFileReaderTest` reads every sample file against `expected.json`, keeps every digit of each position, and refuses each crafted file. `LocalPlaneTest` checks area, perimeter and centroid against proj4j.
- **Refused files:** step 4, and `KmlLandFileReaderTest`: a DTD, a file that is not KML, a KMZ with no KML or cut short, more than 1,000 entries, more than 100 times its size unpacked, more than 200 MB unpacked, and an upload over the land file limit.
- **Open defects:** step 9, and `SiteImportTest` and `SiteUseCasesTest`: a refused confirmation lists every reason and changes nothing.
- `SiteApiTest` runs against real Postgres, PostGIS and SeaweedFS: a recorded file becomes the project's site and comes back byte for byte; a corrected file and an edit make revisions 2 and 3 with the same IDs; 2 confirmations at the same moment make 1 site; another tenant finds nothing; and the largest recorded file, of 15,672 shapes, opens for review within 10 seconds.

Arun Patra checks the slice himself on his own sample files (Q20).

## 14. The guardrails

```bash
make verify
```

It passes. Phase 5 added:

- **Architecture:** `DefaultSetbackEntity` is listed as global; every other new entity carries a tenant ID.
- **API tests**, each exchange checked against `contracts/site.yaml` (`SiteControllersTest`): a change the draft does not allow, a reader's change and an old version refused, the land file limit in bytes, and the match candidates with their overlap or match distance.
- **Browser:** the project page's Site section, the review and the site page in both themes with axe. In these tests every imagery request is answered with a tile drawn by the test, so no key and no network are needed.
- **Voice:** the new strings pass the voice linter with 0 errors.

## What is not here yet

- No DXF, DWG or drawing by hand: backlog (ADR 038).
- No moving corners in review (Q19).
- No setbacks per design, no impact report, no pinning: phase 7, Detailed Design.
- No contours or elevation: phase 6.
