# Site: glossary

The words of the Site context. Nothing here is agreed yet: the terms are those of the domain expert's board, and O13 settles them. Nothing is built, so no term has a name in code.

| Term            | Meaning                                                                                                                            | What users say   | Name in code                                | Not to be confused with                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Site            | The land available to a project: its plots and the obstacles on them (B2, B6, B7).                                                 | Not recorded yet | none yet                                    | A plant, which is the plots that 1 design chooses (B11). Contour, the elevation of the land. |
| Site version    | 1 fixed state of a site. A change to the site makes a new one (B4).                                                                | Not recorded yet | none yet                                    | A contour version                                                                            |
| Site import     | A file or a drawing being turned into site data. It holds a draft that the user reviews, then confirms or discards (architecture). | Not recorded yet | none yet (`SiteImport` in the architecture) | A site version, which exists only after the user confirms                                    |
| Draft           | The plots and obstacles in a site import, not confirmed yet (architecture).                                                        | Not recorded yet | none yet                                    | A site version                                                                               |
| Plot            | 1 closed boundary with its own area and perimeter. Plots may be disjoint and far apart (B6).                                       | Plot             | none yet                                    | The plots that a design chooses to build on (B11)                                            |
| Obstacle        | Something on the land, of any shape, that a design must take into account. Height 0 means surface; above 0 it casts a shadow (B7). | Obstacle         | none yet                                    | A setback, which belongs to a design (Q1b)                                                   |
| Obstacle type   | What an obstacle is, such as a transmission line. The default setback depends on it (Q1).                                          | Not recorded yet | none yet                                    | Obstacle                                                                                     |
| Contour         | The elevation of the land, as its own model with its own versions (B9, Q2).                                                        | Contour          | none yet                                    | Site version                                                                                 |
| Grid substation | The substation at the grid, with a location (B10). Whether it has its own versions is open (O3).                                   | Not recorded yet | none yet                                    | An obstacle                                                                                  |
| Site centroid   | The centre point of the site. It drives pitch and tilt (B14).                                                                      | Not recorded yet | none yet                                    | The location of the grid substation                                                          |
| Buildable area  | The land left to build on once a design applies its setbacks (A2). It belongs to the design.                                       | Not recorded yet | none yet                                    | The area of a plot or a site                                                                 |
| Pin             | A design keeps 1 fixed version until the user moves it (B5).                                                                       | Not recorded yet | none yet                                    | Following the newest version                                                                 |

## Differences still open

| Field term       | Repository term                                        | Interview ID | Decision needed from |
| ---------------- | ------------------------------------------------------ | ------------ | -------------------- |
| Plot             | Parcel                                                 | O13          | Arun Patra           |
| Obstacle         | Obstruction                                            | O13          | Arun Patra           |
| Contour          | Terrain                                                | O2, O13      | Arun Patra           |
| Not recorded yet | Exclusion, used in the architecture beside obstruction | O13          | Arun Patra           |
