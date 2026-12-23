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

Drop `Budharmora.kmz`. The review opens on its own page, full window, at the step **Boundary**. It says **Tick the plots that are your land**, with 1 row, **Outline 1**, 24.5 ha, ticked: the boundary around the file's 8 parcels. With the key set, the parcels sit on the field boundaries in the imagery, near Budharmora in Gujarat, and the attribution **Powered by Esri** shows at the foot of the map.

Clear the box. **Continue** is off, as a site has at least 1 plot. Tick it again.

## 6. Mark the plots and save

To keep each parcel as a plot of its own, press **Choose manually** and tick the folder **Budharmora Land**: its 8 parcels and their 8 label points. Press **Accept 16 as plots**. The parcels are plots, and the points stay other shapes, as a point has no area.

Press **Continue without obstacles**. The last step, **Check your site**, shows the total area, 24.4 ha, and each group closed with its count: **Added**, 8, and **Good to know**, 1. Press **Save**. The project page opens and says **The site is ready**, saved as revision 1. Press **Open site**.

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
- `audit_log`: `site-import.started`, `site-import.shapes-marked`, `site-import.obstacles-checked` and `site-import.confirmed`, and later in this walkthrough `site-import.defect-resolved`, `site-import.repair-undone`, `site-import.points-joined` and `site-import.match-confirmed`.

## 8. An open boundary

In a new project, import `synthetic-open-boundary.kml`: 2 lines, **Plot with a gap of 40 m** and **Plot with a gap of 150 m**. The review says **No boundary found**, as neither line is closed. Press **Choose manually**, tick both lines and press **Accept 2 as plots**.

The review says **Fix this area first**: the ends of the second line are 150 m apart, and only a gap of up to 100 m is closed for you. The choices are **Close it with a straight line**, 150 m, and **Leave Plot with a gap of 150 m out**. Press **Close the gap**, then **Continue without obstacles**. The last step shows 24.0 ha and **Added**, 2. **Good to know** says **1 repair was made for you**, the gap of 40 m, with its **Undo**.

## 9. A boundary that crosses itself

In a new project, import `synthetic-crossing.kml`. The review says **Fix this area first**, as the boundary of **Plot 1** crosses itself. The loop is 100 m², more than the 1 m² removed by itself. The choices are **Keep part A**, 12.0 ha, the larger part, chosen first, **Keep part B**, 100 m², and **Leave Plot 1 out**.

The steps **Obstacles** and **Check** stay locked until the area is fixed, so an open defect stops the import. Press **Keep part A**. **Plot 1**, 12.0 ha, is in the list, ticked. Press **Continue** and **Continue without obstacles**: **Save** is on.

## 10. Points walked around a plot

In a new project, import `synthetic-walked-points.kml`: 12 corner points and 1 plot joined from them in file order. **Plot 1**, 11.2 ha, is in the list, ticked. Compare its outline with the land on the map, then press **Continue**. To join other points, clear its box, press **Choose manually** and tick the points: press **Continue with 12 points**, check the order on the map, and press **Join 12 points into a plot**.

## 11. A corrected file

In a new project, import `synthetic-corrected-before.kml`. Press **Continue**, **Accept 1 obstacle**, then **Save**: revision 1, with **Plot 1**, **Plot 2** and the transmission line **TL**.

On the project page, open **Change site**, press **Replace with a new file** and drop `synthetic-corrected-after.kml`. The import has 1 screen, **Check the changes**, as the backend matches each plot and obstacle itself ([ADR 053](../adr/053-the-import-takes-clear-matches.md)). It shows the total area, now 23.2 ha and before 24.0 ha, and each group closed with its count:

- **Corrected**, 2: **Plot 2**, **Now 11.2 ha, was 12.0 ha**, and **TL**, **Shape changed**. The file moves TL about 5 m east. Press **Plot 2**: the map shows its old and its new outline, and **Matched with** names its shape in the file, or **None**.
- **Not changed**, 1: **Plot 1**.
- **Good to know**, 1: **TL · Voltage not known**.

Set **Matched with** for **Plot 2** to **None**. The plot goes to **Removed** and its shape to **Added**. Press **Undo**: Plot 2 is corrected again. Then press **Save**. The project page opens and says **The site is now at revision 2**.

The **Revisions** tab lists **Revision 2**, **Current**, with `synthetic-corrected-after.kml`, and **Revision 1** with `synthetic-corrected-before.kml`, each with its date, who added it, and a button to download the original file.

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select p.revision, p.name, p.id, round(p.area_m2) area_m2 from site_plot p join site_revision r on r.site_id = p.site_id and r.number = p.revision where r.file_name like '"'"'synthetic-corrected%'"'"' order by p.name, p.revision"'
```

Each plot has the same ID in both revisions. Plot 2's area changes from `119999` to `111999` m²: the corrected plot keeps its ID. Revision 1 is unchanged.

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select revision, id, obstacle_kind, line_voltage_v, round(ST_X(ST_StartPoint(shape))::numeric, 8) lon from site_obstacle where name = '"'"'TL'"'"' order by site_id, revision"'
```

TL has the same ID and `TRANSMISSION_LINE` in both revisions, and no voltage, as nobody gave one. Its start moves from `75.00594353` to `75.00599306`.

### Edit the site without a file

On the site page, open **Transmission lines** under **Obstacles** and select **TL**. Its record takes the lists' place, with **Edit names and facts** and **Remove obstacle**. Press **Remove obstacle**. **Edit site** opens, with the message **TL is removed.** and its **Undo** over the map, where TL is gone. In the panel, **Removed**, with a **1**, takes the place of the line with the site's area.

- Open **Removed** and press **Bring back**: TL is on the site again, with its type and voltage, and **Save** is off, as nothing is changed.
- Open **Transmission lines**, select **TL** and type another name. A second after the last key, a check mark shows in the box. **Save** is on, and **Undo** in the bar takes the name back.
- Remove TL again and press **Save**. The site page opens and says **Saved as revision 3**, **1 obstacle removed**. The **Revisions** tab lists revision 3, **Edited from revision 2**.

### 1 change in progress

On the site page, open **Change site** and press **Edit site**, then go back with the arrow in the bar. The project page says **Site change not saved**, with the revision it started from and the date, and its 1 action is **Continue**. **Change site** offers only **Remove site** ([ADR 043](../adr/043-one-change-in-progress-per-project.md)). Press **Continue**, then **More** and **Discard changes**, and agree: the project page opens, and **Change site** offers all 3 changes again.

### Remove the site

Import `synthetic-corrected-after.kml` again and leave its review with **Back**. On the project page, open **Change site** and press **Remove site**. The question says how many revisions stay in the record, and that the import in review, `synthetic-corrected-after.kml`, is discarded. Press **Remove site**: a message says **Site removed**, and the project page has **Add the site** again. The site, its revisions and its imports stay in the database, with the site `REMOVED` ([ADR 049](../adr/049-a-site-can-be-removed.md)). A new import makes a new site, at revision 1.

### Another shape for a plot

In a new project, import `synthetic-moved-match-before.kml`: 2 plots that share half their land. Its outline is 1 plot, joined from both. Press **Continue**, **Continue without obstacles**, then **Save**. Replace it with `synthetic-moved-match-after.kml`: **Corrected**, 1, **Now 6.9 ha, was 6.7 ha**.

Press the plot. **Matched with** offers its joined shape first, then **Plot 1**, **Plot 2** and **None**. Choose **Plot 1**: the plot is **Now 4.5 ha, was 6.7 ha**, and keeps its ID. **Undo** takes the joined shape again.

### Different land

Import `Budharmora.kmz` again over the site of `synthetic-corrected-before.kml`. No plot matches, so the 3 steps of a first import follow. The first says **This land does not match revision 1.** The last, **Check the changes**, shows the total area, new 24.5 ha and before 24.0 ha, with **Added**, 1, and **Removed**, 3. Open **Removed** and press **Plot 1**: the map goes to where it was. Press **More** and **Discard import** to leave the site as it is.

### Something to fix

When a boundary in the new file is open or crosses itself, **To fix** comes first, and is open. Its row opens the question that puts it right, as in steps 8 and 9, and the answer leads back to the changes. Until then **Save** is off, and the bar says **1 shape needs to be fixed.** An area that is left out no longer stops it.

## 12. On a phone

Narrow the window to 360 px. The review and the site page keep the map on top, with the shapes and details in a sheet below it. Nothing scrolls sideways.

## 13. The exit check

The exit check: fixture files land in the right place on the map; an unreadable file is rejected with a voice-compliant message; an open defect in a used shape stops the confirmation.

- **The right place:** step 5 shows Budharmora's parcels on its fields. `KmlLandFileReaderTest` reads every sample file against `expected.json`, keeps every digit of each position, and refuses each crafted file. `LocalPlaneTest` checks area, perimeter and centroid against proj4j.
- **Refused files:** step 4, and `KmlLandFileReaderTest`: a DTD, a file that is not KML, a KMZ with no KML or cut short, more than 1,000 entries, more than 100 times its size unpacked, more than 200 MB unpacked, and an upload over the land file limit.
- **Open defects:** steps 8 and 9, and `SiteImportTest` and `SiteUseCasesTest`: a refused confirmation lists every reason and changes nothing.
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
