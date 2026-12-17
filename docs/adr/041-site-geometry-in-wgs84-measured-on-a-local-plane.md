# 041. Site geometry in WGS 84, measured on a plane centred on the site

- Status: Proposed
- Date: 17 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: the words of [ADR 004](004-postgres-with-postgis-on-rds.md): its "boundary parcels, obstructions and exclusions" are now plots and obstacles

## Context and problem statement

The Site model stores positions in WGS 84 and measures area, perimeter and setbacks on the ground. WGS 84 positions are in degrees, so they cannot be measured directly in metres. This ADR answers how shapes are stored, where and how they are measured, and when 2 shapes count as identical.

## Decision drivers

- Areas and setbacks are rules of the domain, so they are worked out and tested there, without a database.
- The same method must give areas, distances and setbacks, so that they agree with each other.
- The measuring error must be far below the error of the land data.

## Considered options

1. Store WGS 84, and measure in the domain on a plane centred on the site.
2. Store WGS 84, and measure in the domain on the site's UTM zone.
3. Store WGS 84, and measure in the database with PostGIS.
4. Store positions in a projected coordinate system, such as UTM.

## Decision outcome

Chosen option: "a plane centred on the site". It is a transverse Mercator projection with its centre at the site's centroid and a scale of 1 there.

The areas in 12 of the 14 sample files were measured on both planes and compared with the exact area on the WGS 84 ellipsoid. The other 2 files hold no area element.

| Plane               | Largest error in the sample files |
| ------------------- | --------------------------------- |
| Centred on the site | 0.0001%                           |
| UTM zone            | 0.07%                             |

For a plot 50 km from the centre, the centred plane is wrong by 0.006%.

Option 2 has an error that depends on where in the zone the site is, and a site can cross 2 zones. Option 3 puts domain rules in SQL, which only the allowlisted read adapter may contain. Option 4 ties the stored land to 1 zone, and the map and KML both use WGS 84.

**Storage:**

- Shapes are PostGIS `geometry` columns in `EPSG:4326`, as ADR 004 says, mapped by Hibernate Spatial in the persistence adapter. The domain uses JTS.
- Positions are stored as read from the file, without rounding. Heights in the file are not stored: elevation belongs to the contour.
- The source records the coordinate system of the original file, and the original file is kept.

**Measuring:**

- Area, perimeter and distance are horizontal, at the height of the ellipsoid. Slope is not included.
- Areas in m² and perimeters in m are worked out once, when a revision is created, and stored with it. A revision never changes, so they never go stale.
- The buildable-area preview uses the same plane and is not stored.

**Identical shapes:** 2 shapes are identical when their corners are in the same places, to within 1 cm, whatever corner or direction they start from. So a file saved again by another program still matches.

### Consequences

Good:

- The rules for areas and setbacks have fast tests, without Spring or a database.
- The measuring error is far below the error of a boundary sketch, which issue 17 puts at metres.

Bad:

- The projection is our own small piece of code in the domain, because the domain may use only JTS. Tests check it against known values.
- For a plot 100 km from the centre, the error is 0.02%. A wind site could need another method.
- A horizontal area is less than the surface area of sloping land.

**Cost of reversing it:** low for the measuring method, because the positions are kept: areas are worked out again for new revisions. High for the stored coordinate system, because every stored shape would be converted and lose precision.

### Confirmation

- Domain tests compare areas with the exact ellipsoid values for sample files, to within 0.001%.
- The architecture rules already keep native SQL out of the Site adapter.

## More information

- [Data and persistence](../architecture/software-architecture.md#data-and-persistence)
- [The Site model](../domain/site/model.md)
- [The Site interview](../domain/site/interview.md): Q11, Q24, Q27
- Related: [004](004-postgres-with-postgis-on-rds.md), [039](039-immutable-site-revisions-pinned-by-designs.md)
