# Verify phase 4 by hand

Phase 4 added the Equipment Catalog: PV modules and inverters, read from the PAN and OND files that PVsyst exports. Each organisation keeps its own catalog, and platform staff keep a global one that organisations copy items from. Each item keeps its revisions: a new file adds a revision and never changes an old one, so a design keeps the spec it was made with. An item is archived, never deleted. Files go from the browser straight to object storage (SeaweedFS locally) through a URL the API signs ([ADR 032](../adr/032-equipment-catalog-in-the-first-release.md), [ADR 033](../adr/033-local-object-storage.md)). This walkthrough shows each part running on your machine in about 20 minutes. Each step gives the command or address and what you should see; the values come from runs on 14 and 15 Dec 2026.

## Before you start

- Phase 3's walkthrough works on this machine ([verify-phase-3.md](verify-phase-3.md)).
- `.env` has the storage values that `.env.example` lists: `S3_PORT`, `S3_BUCKET` and a key pair of your choice in `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` (the development guide, ["Object storage"](../../DEVELOPMENT.md#object-storage)).
- You can sign in as both test users ([sign-in-as-the-test-user.md](sign-in-as-the-test-user.md)): the tenant user `claude+clerk_test@example.com`, an admin, and the staff user `claude-staff+clerk_test@solarlayout.app`. Both use the code `424242`.
- The files come from `fixtures/public/`: 5 PAN and 6 OND files, each a different variation, with their expected values in `fixtures/public/expected.json`.

## 1. Start everything

```bash
make dev
```

Compose starts SeaweedFS next to Postgres and creates the bucket. Wait for `Started SolarLayoutApplicationKt` and `Ready`. Flyway applies `V6__equipment_catalog` on the first start: 8 tables, a global and a tenant table for each kind and its revisions.

## 2. Signed out, the API refuses

```bash
curl -i http://localhost:8080/v1/equipment/pv-modules
```

`401` with `"type":"urn:solarlayout:problem:authentication-required"`.

## 3. An empty catalog

Sign in as the tenant user. The sidebar has **PV modules** and **Inverters** under **Projects**.

`/equipment/pv-modules` has 2 tabs, **Your organisation** and **Global catalog**. With nothing imported, the first shows **No PV modules yet**, 1 line on where a module comes from, and 1 **Import PAN file** button.

## 4. Import a PAN file

Press **Import PAN file** and drop `fixtures/public/pan/Heliene_144HC-585-M10-NTYP-SL-Bifacial_2.PAN` on the drop zone, or press **Choose file**.

The file row shows the upload, then the backend reading the file, and the module's page opens: `144HC-585 M10 NTYP SL Bifacial`. Its spec is in datasheet units, and each value matches `expected.json`:

| Value                              | Shown                                                              |
| ---------------------------------- | ------------------------------------------------------------------ |
| Nominal power                      | 585 W                                                              |
| Short-circuit current              | 14.14 A                                                            |
| Open-circuit voltage               | 51.79 V                                                            |
| Temperature coefficient of current | 7.33 mA/°C                                                         |
| Temperature coefficient of power   | -0.31 %/°C                                                         |
| Bifaciality                        | 80%                                                                |
| Length × width                     | 2,279 × 1,134 mm                                                   |
| Efficiency                         | 22.64%                                                             |
| SHA-256                            | `33b07b5652b06ff65702be62ba7db392f870e9f1e67ae09b5e7252bfb1d5d30c` |

`fixtures/public/pan/Heliene_132HC-535-M10-NTYP-SL.PAN` is monofacial (`BifacialityFactor=0`): its page has no bifaciality row. `Silfab_SIL-440QD.PAN` has no `muVocSpec`: its page has no voltage coefficient row.

## 5. A wrong file

On **Import PAN file**, drop `fixtures/public/ond/CPS_CPS-SCH350KTL-DO-US-800.OND`. The page says **File not imported**: the file is not a PAN file, and the message asks for the PAN file that PVsyst exports. Nothing is added.

## 6. What the import wrote

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select r.number, r.nominal_power_w, r.short_circuit_current_a, r.isc_coefficient_a_per_k, r.width_m, r.length_m, r.file_size_bytes, r.file_key from pv_module m join pv_module_revision r on r.item_id = m.id" -c "select action, count(*) from audit_log where action like '"'"'pv-module%'"'"' or action like '"'"'inverter%'"'"' group by 1"'
```

- `pv_module_revision`: `1 | 585 | 14.14 | 0.00733 | 1.134 | 2.279 | 2190`, in SI: amperes per kelvin, metres. The `file_key` is under `tenants/<your ten_ ID>/equipment/`, where the original file stays.
- `audit_log`: `pv-module.imported`, and later in this walkthrough `pv-module.revised`, `pv-module.archived`, `pv-module.copied` and `inverter.imported`.

## 7. A new file is a new revision

On the module's page, press **Replace file** and drop a PAN file. The dialog closes, and **Revisions** lists revision 1 and revision 2.

Open `?revision=1` on the module's address (or the **Revision 1** link). The page shows that revision's spec, with a note that the latest is revision 2 and a link to it. `?revision=9`, a revision the item never had, says **Revision not found** and links to the latest.

## 8. Archive

Press **Archive PV module**. The dialog says what archiving keeps and that it cannot be undone; confirm it. The page shows an **Archived** tag and the date, **Replace file** and **Archive** are gone, and the module leaves the list. Its revisions stay readable at the same addresses: a design that pins one still reads it. The API refuses a new revision of an archived item with `409` and the code `item-archived` (`EquipmentApiTest`).

## 9. An inverter

On `/equipment/inverters`, import `fixtures/public/ond/Sungrow_SG3300UD-20_20230419_V1.OND`. Its page shows `SG3300UD-20`: 3,300 kW nominal and 3,960 kW maximum AC power, an MPP range of 938 to 1,500 V, 3 MPP trackers, 5 DC inputs, efficiencies of 97% and 95%, and no transformer. Power reads in kilowatts from 10 kW up.

## 10. The admin console, as staff

Staff change the global catalog in the admin console, apart from the app. As the tenant user, open the avatar at the right end of the header: the menu shows your name and email, **Manage account** and **Sign out**, and no admin console. Open `http://localhost:3000/admin` anyway: the page says **You do not have access to this page**, **The admin console is for platform staff.**, with **Go to projects**. The page answers with status 200, as every page of this app does: Next.js sends the start of the page before any access check runs. The admin API refuses the same person with `403` (`EquipmentControllersTest`).

Sign out from the same menu, and sign in as the staff user. The avatar menu now also has **Admin console**; it opens `/admin`, with its own sidebar: **Admin console**, then **Global catalog** with **PV modules** and **Inverters**, and **Go to the app** at the foot. The home says **Organisations copy items from here into their own catalog.** and links to both lists.

- **Inverters** with none yet shows **No inverters in the global catalog yet**, 1 line on what an import adds, and **Import OND file**.
- Import `fixtures/public/ond/Fronius_Galvo-3.1-1.OND`. The item opens under `/admin/equipment/inverters/invrt_…`: **Galvo 3.1-1_OND**, Fronius International, 3,100 W, single-phase, 1 MPPT, with **Replace file** and **Archive inverter**.
- The list shows it: 3,100 W, revision 1. Its file is stored under `global/equipment/`, and the changes went to `/v1/admin/equipment/**`, which only a staff token passes.

Import `fixtures/public/pan/Silfab_SIL-440QD.PAN` the same way under **PV modules**, for the next step. Its page opens under `/admin/equipment/pv-modules/modl_…`: **SIL-440QD**, Silfab Solar Inc., 440 W, with its file under `global/equipment/`.

## 11. Copy from the global catalog

Sign out, and sign in as the tenant user again. On `/equipment/pv-modules`, open the **Global catalog** tab and the Silfab module: it carries the **Global catalog** tag and 1 action, **Copy to your organisation**. Press it. The copy opens as your organisation's item, **Copied from the global catalog** with a link back, and with **Replace file** and **Archive**. The copy's revision points at the same stored file as the global one; nothing is uploaded twice.

## 12. On a phone

Narrow the window to 360 px. The list becomes a record list, the spec stacks label over value, the long digest wraps, and the revisions become a record list. Nothing scrolls sideways.

## 13. The exit check

The exit check: fixture PAN and OND files import with correct values, and an archived item stays readable where pinned.

- `PvsystSpecReaderTest` reads all 11 files in `fixtures/public/` against `expected.json`: 15 tests, 0 failures. It also proves a module file is refused as an inverter and the reverse, and that a missing or out-of-range value is named.
- `EquipmentApiTest` runs against real Postgres and SeaweedFS: the Heliene PAN file imports to the global catalog with 585 W and 14.14 A; the CPS OND file imports to a tenant's catalog with 350,000 W, 15 MPPTs and no transformer; and an archived copy refuses a new revision with `409` while its revision 1 stays readable. 3 tests, 0 failures.
- Steps 4, 7, 8 and 9 above show the same in the app.

## 14. The guardrails

```bash
make verify
```

It passes. Phase 4 added:

- **Architecture:** the 4 global entities are allowed without a tenant ID; every other new entity carries one.
- **API tests**, each checked against the contract: an upload over 256 KiB (`422`, `too-large` with its `limit`), a file that gives no spec (`422`, naming the values it lacks), an archived item (`409`), staff-only changes to the global catalog, and paging by cursor that keeps the catalog.
- **Storage tests** against SeaweedFS: a signed upload accepts only the size in its signature, and only at its own key.
- **Browser:** the list, an item, the import page and the admin console in both themes with axe; the list and item at 360, 768 and 1280 px.
- **Voice:** the new strings pass the voice linter with 0 errors.

## What is not here yet

- No design pins a revision yet: Pre-bid Estimation and Detailed Design do, in a later phase. "Pinned" above means the revision's own address.
- No search or filter in the lists; a list pages by cursor.
- No trackers, structures or batteries: PV modules and inverters only.
