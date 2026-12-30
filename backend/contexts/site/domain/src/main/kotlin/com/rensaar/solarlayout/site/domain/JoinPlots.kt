package com.rensaar.solarlayout.site.domain

import java.time.Instant

/**
 * Joins the 2 plots at these places, which overlap, into 1 plot with their
 * outer boundary. It has the name and the own setback of the larger one
 * (A139), and what the user said about land that either shares with a third
 * plot. The 2 are left out.
 */
fun SiteImport.joinPlots(
    one: Int,
    other: Int,
    current: SiteRevision?,
    at: Instant,
): SiteImport =
    change(at, UserAction.JOIN_PLOTS) {
        val places = setOf(one, other)
        overlapsOf(places, current)
        withJoined(places, current)
    }

/** The plot at [place], and the plots [from] which the user joined it, because they overlapped. */
data class PlotJoin(
    val place: Int,
    val from: List<Int>,
)

/** The plots that the user joined. One that was joined again is in the plot that it is now a part of. */
val SiteImport.joinedPlots: List<PlotJoin>
    get() {
        val parts =
            changes
                .filter { it.action == UserAction.JOIN_PLOTS && !it.isUndone }
                .associate { change -> change.added.single().let { it.place to it.joinedFrom } }

        fun from(place: Int): List<Int> = parts[place]?.flatMap(::from) ?: listOf(place)
        return shapes
            .filter { it.mark == Mark.PLOT && it.place in parts }
            .map { PlotJoin(it.place, from(it.place).sorted()) }
    }

/** The draft with the plots at these [places] joined into its last shape. */
internal fun SiteImport.withJoined(
    places: Set<Int>,
    current: SiteRevision?,
): SiteImport {
    val parts = places.sorted().map(::shapeAt)
    val larger = parts.maxBy { checkNotNull(it.measuredArea).squareMetres }
    val joined = joinedAreas(parts, shapes.size + 1).markedAs(Mark.PLOT)
    val matched =
        matchOfJoined(joined, parts, current)?.let { joined.matchedAs(it, checkNotNull(current)) } ?: joined
    return copy(
        shapes =
            shapes.with(parts.map { it.leftOut() }) +
                matched.copy(name = larger.name, ownSetback = larger.ownSetback),
        sharedLandAnswers = sharedLandAnswers.joined(places, joined.place),
    )
}

/**
 * The plot of the [current] revision that the [joined] plot is: 1 that its
 * [parts] were matched with, or 1 that no shape has. The user's word about any
 * other plot stays (A107, A114).
 */
private fun SiteImport.matchOfJoined(
    joined: DraftShape,
    parts: List<DraftShape>,
    current: SiteRevision?,
): Match? {
    if (current == null) return null
    val ofParts = parts.mapNotNull { it.landId }.toSet()
    val taken = shapes.mapNotNull { it.match?.id }.toSet() + UserMatches(changes).lands - ofParts
    val free = current.landIds.filter { it is PlotId && it !in taken }
    return Matching(current).likeliest(free, listOf(joined))[joined.place]
}

/**
 * The answers with the plots at these [parts] now joined at [place]. When the
 * user said 2 different things about the land with a third plot, the user is
 * asked again.
 */
private fun List<SharedLandAnswer>.joined(
    parts: Set<Int>,
    place: Int,
): List<SharedLandAnswer> {
    val moved =
        filter { it.places != parts }
            .map { SharedLandAnswer(it.keeper.joinedIn(parts, place), it.other.joinedIn(parts, place)) }
            .distinct()
    val answers = moved.groupBy { it.places }
    return moved.filter { answers.getValue(it.places).size == 1 }
}

private fun Int.joinedIn(
    parts: Set<Int>,
    place: Int,
) = if (this in parts) place else this

/** These [parts], which are areas that touch or overlap, as 1 plot at [place]. */
internal fun joinedAreas(
    parts: List<DraftShape>,
    place: Int,
): DraftShape {
    val boundary = outerBoundaryOf(parts.map { checkNotNull(it.plotShape) })
    val folder = parts.map { it.folder }.reduce(::sharedFolder)
    val joined = DraftShape(place, null, folder, boundary, joinedFrom = parts.map { it.place })
    return joined.checked(joined.check())
}
