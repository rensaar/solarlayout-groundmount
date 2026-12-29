package com.rensaar.solarlayout.site.domain

/**
 * Matches a [draft] again after the boundaries at these [places] changed:
 * those shapes, the joined [outlines] that this changes, and their parts
 * (A119). What the user said about a match stays, and so does a match that no
 * likelier shape takes.
 */
internal class Rematching(
    private val draft: SiteImport,
    private val current: SiteRevision,
    private val places: Set<Int>,
    private val outlines: List<DraftShape>,
) {
    private val matching = Matching(current)

    /** The shapes of the draft, and after them each new outline that was taken as a plot. */
    fun shapes(): List<DraftShape> {
        val matches = matches()
        val added = outlines.filter { it.place > draft.shapes.size && it.place in matches }
        val matched = (draft.shapes + added).taking(matches)
        // A plot inside an outline that is now taken would be the same land twice, unless both were there (A120).
        val taken = matched.filter { it.place in matches && it.joinedFrom.isNotEmpty() }
        val left = matched.replacing(taken.associate { it.place to checkNotNull(it.plotShape) })
        return left.with(matched.filter { it.place in matches })
    }

    /**
     * With the areas that nobody has marked, a changed shape may now cover
     * enough of a plot that the largest of them is taken (Q67).
     */
    private fun matches(): Map<Int, Match> {
        val said = UserMatches(draft.changes)
        val (again, settled) = draft.ownShapes.partition { it.place !in said.places && isDrawnAgain(it) }
        // An outline joined from the shape as it was is no longer in the file.
        val gone = again.filter { it.isJoinedFromChanged && it.place !in outlines.places }.places
        val free = (again + outlines.filter { it.place !in said.places }).distinctBy { it.place }
        return matching.likeliest(
            lands = current.landIds - said.lands - settled.mapNotNull { it.match?.id }.toSet(),
            shapes = free.filter { it.place !in gone },
            loose = settled.filter { it.isLooseArea },
            held = settled.filter { it.landId is PlotId },
        )
    }

    private val parts by lazy {
        val joined = draft.ownShapes.filter { it.isJoinedFromChanged }
        (joined + outlines).flatMap { it.joinedFrom }.toSet()
    }

    /**
     * Whether this is a changed shape, a plot joined from 1, or a part of
     * that plot or of the outlines. A part that is no matched plot is only one
     * while nobody has marked it.
     */
    private fun isDrawnAgain(shape: DraftShape): Boolean {
        val isFree = shape.landId is PlotId || (shape.mark == null && shape.match == null)
        return shape.place in places || (isFree && (shape.place in parts || shape.isJoinedFromChanged))
    }

    private val DraftShape.isJoinedFromChanged get() = joinedFrom.any(places::contains)

    /**
     * The shapes with the new [matches]. A shape whose plot another takes is
     * left out when 1 of them holds the other, and is new land if not (A114).
     */
    private fun List<DraftShape>.taking(matches: Map<Int, Match>): List<DraftShape> {
        val takenBy = filter { it.place in matches }.associateBy { matches.getValue(it.place).id }
        return map { shape ->
            val match = matches[shape.place]
            val other = shape.match?.takeIf { shape.origin == Origin.FILE }?.let { takenBy[it.id] }
            when {
                match != null -> shape.matchedAs(match, current)
                other == null -> shape
                areNested(shape, other, matching.plane) -> shape.leftOut()
                else -> shape.copy(match = null, name = shape.nameInFile ?: shape.name, ownSetback = null)
            }
        }
    }
}
