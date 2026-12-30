# Keep geometry fast

Rules for code that works on shapes: how its time and memory may grow with the size of the land, and how that is checked. Read them before writing or changing an algorithm.

[ADR 050](../adr/050-time-and-memory-have-limits.md) sets the limits, and this guide says how to keep them. If the 2 differ, the ADR wins.

## 1. The sizes to build for

| Size    | Sample file          | Shapes in the file |
| ------- | -------------------- | ------------------ |
| Small   | `Balaton.kmz`        | 4                  |
| Middle  | `Solapur.kmz`        | 25                 |
| Largest | `lakhusar_input.kmz` | 15,672             |

Code works for all 3, and nothing is built for more than the largest. Later contexts add their own row, such as the number of tables or cable routes in the largest design.

## 2. Time: at most n log n

- Work grows with the number of shapes, or of their corners, at most as n log n. Twice the input takes a little over twice the work, never 4 times.
- Never compare each shape with each other shape. Find the near ones with an index (`STRtree`), then do the exact work on those only.
- When 1 shape is compared with many, prepare it once (`PreparedGeometry`, or `IndexedFacetDistance` for distances).
- No search through a list inside a loop. Build a map or a set once, before the loop.
- An exception is allowed when the input is small by nature. Its KDoc says what grows, how, and why it stays small.

## 3. Memory: hold only what the answer needs

- 1 request at the largest size works in a heap of 1 GB, the setting that the application-start tests use today.
- Memory held grows at most in line with the input. Never hold a table of each shape against each other shape.
- Pass large input through as a stream or in pages. Do not keep a second copy of a draft or of a geometry.
- Do not build objects or strings in a loop only to throw them away.
- When memory runs out, look at the algorithm first. A larger heap is the last answer, and it is agreed in review.

## 4. Structure: an algorithm is a thing with a name

- Each algorithm is a small class in `domain`, named in the words of the glossary. Its KDoc says what it finds, how, and how it grows.
- Use JTS and the standard library before writing a new one. For a known problem, such as a shortest path or a minimum spanning tree, use a proven library or the textbook algorithm by name. A library other than JTS in `domain` needs an ADR.
- A rule and the search that serves it are separate, so each can be read and tested alone.

## 5. Checks: cheap, and only where they matter

- **Everyday tests use small, drawn shapes.** New code is not tested against the largest file by default.
- **A growth test, only for an algorithm that can grow badly.** Run it at n and at 2n, with n of about 1,000, and count the work: pairs compared, or bytes allocated. The second is at most 2.5 times the first. It uses no clock. Count bytes several times for each size and compare the least counts: the compiler removes allocations from code that runs often, so 1 count can be twice another for the same work.
- **Speed at the largest size is measured by hand:** when an algorithm is new or changed, and on staging. No test in `make verify` checks speed or growth. A test may read the largest file to check what it holds.
- **Growth tests are stress tests:** they run by hand, never in CI. [Run a stress test](run-a-stress-test.md) says when, how, and what to write in the pull request.
- **How to measure:** run the algorithm once on the largest file, and write the time and the memory in the pull request. It is not a job, and there is no nightly run.

## 6. In review

The reviewer asks 4 questions about each algorithm: what grows, how fast, what it holds in memory, and what bounds it. The DDD session asks them on every pull request that touches geometry.
