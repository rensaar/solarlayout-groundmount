# 032. Equipment Catalog in the first release: items, revisions, files and permissions

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers, with the product owner
- Supersedes: none
- Amends: none; it settles what the architecture's core domain table and ADR 017 leave open for the Equipment Catalog

## Context and problem statement

The architecture names the Equipment Catalog's aggregates (`PvModule`, `modl_`; `Inverter`, `invrt_`), its rules (global items owned by staff, tenant items optionally copied from a global item, immutable spec revisions, archive only) and its source files (PVsyst PAN and OND, kept in S3). ADR 017 says designs pin a spec revision. Neither says what a pin holds, where a revision comes from, what a copy takes, how global and tenant items are stored under the tenant isolation rule, or which permissions guard the catalog. Phase 4 builds the catalog, and phase 7 pins its revisions.

## Decision drivers

- A design must keep the exact equipment values it was made with (ADR 017).
- Every tenant table carries `@TenantId`; only tables listed as global may lack it (ADR 007).
- Equipment data reaches engineers as PVsyst files; values typed by hand invite errors.
- Staff manage global items from the admin API under `/v1/admin` (ADR 013).
- Phase 7 needs to read a pinned revision of an item that may since have been archived.

## Considered options

1. Separate global and tenant tables, revisions from file imports only, pins by item and revision number.
2. 1 table per aggregate with a nullable tenant column.
3. Revisions also entered by hand in a form.

## Decision outcome

Chosen option 1. A nullable tenant column breaks the rule that each tenant row carries its tenant and that Hibernate filters it, so global rows would need native SQL or a second filter. Entering specs by hand is left for later: no user has asked for it, and every sample file imports.

**Items and revisions:**

- A PV module or inverter is an item with 1 or more numbered spec revisions, from 1. A revision never changes.
- A revision comes from importing a PAN file (module) or an OND file (inverter). Adding a revision imports a new file for the same item.
- Each revision keeps its original file in object storage: the object key, file name, size and SHA-256. The API stores only these (architecture, "Files").
- An item's version counts its changes (a new revision, archiving) and is its ETag (ADR 031).
- Archiving is final in the first release. An archived item gets no new revisions and cannot be copied, but each of its revisions stays readable.
- Values are SI: W, V, A, m, kg; temperature coefficients per kelvin; efficiencies and bifaciality as fractions. The parser converts PVsyst's units (kW, mA/°C, mV/°C, %/°C, %).
- An inverter's efficiency curves stay in its original file, not in the spec. OND files give the main curve in W or in kW, and some give curves only at 3 input voltages; the energy yield, which first needs the curves, decides how to read them.

**Global and tenant items:**

- Global items and their revisions live in their own tables, listed as global in the architecture rules. Tenant items and revisions carry `@TenantId`.
- A tenant reads global items and its own. It writes only its own.
- A copy of a global item is a new tenant item whose revision 1 is the global item's latest revision, with the same values and the same original file. It records the global item it came from. Later revisions of the global item do not reach the copy.
- Staff create, revise and archive global items through `/v1/admin/equipment/**`.

**Pins:** a design pins an item ID and a revision number. The application API reads that revision whether the item is global or the tenant's, and whether or not it is archived.

**Permissions:** `equipment:read` to read the catalog, held by every role; `equipment:manage` to import, revise, copy and archive tenant items, held by admins and members. Global items need the staff claim, not a permission.

### Consequences

Good:

- Designs keep their equipment values, and an archived item stays readable for each design that pins it.
- Tenant isolation stays a build rule, with no exception for the catalog.
- Each value traces back to the file it came from.

Bad:

- Global and tenant storage repeat 4 small tables. Shared column mappings keep the repetition to the table names.
- A copy does not follow later global revisions. The copy records its source, so a later phase can offer an update.
- No one can correct a value without a new file.

### Confirmation

Domain tests prove the revision, archive and copy rules. Application tests prove that an archived item's pinned revision stays readable, and the architecture rules list the global entities by name.

## More information

- [Core domain model](../architecture/software-architecture.md#core-domain-model)
- [Tenant isolation](../architecture/software-architecture.md#tenant-isolation)
- Related: [007](007-shared-schema-tenant-isolation.md), [012](012-permission-based-authorisation.md), [013](013-staff-role-and-admin-api.md), [017](017-immutable-equipment-spec-revisions.md), [031](031-concurrency-idempotency-pagination-and-validation.md), [033](033-local-object-storage.md)
