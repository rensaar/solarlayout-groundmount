package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.TickedPlots
import com.rensaar.solarlayout.site.domain.UnknownShape
import com.rensaar.solarlayout.site.adapter.web.api.AcceptOutlines as ApiAcceptOutlines
import com.rensaar.solarlayout.site.adapter.web.api.MapArea as ApiMapArea
import com.rensaar.solarlayout.site.adapter.web.api.Selection as ApiSelection
import com.rensaar.solarlayout.site.adapter.web.api.TickedPlots as ApiTickedPlots

// How a request of contracts/site.yaml selects shapes, as the use cases take it.

/** The 1 way that a request selects shapes. */
internal fun ApiSelection.toSelection(): Selection =
    listOfNotNull(
        places?.let { Selection.Places(it.toSet()) },
        folder?.let(Selection::Folder),
        mapArea?.toMapArea(),
    ).singleOrNull() ?: throw invalid("selection")

/** The plots that the user ticked. Without either list, the request says nothing. */
internal fun ApiTickedPlots.toDomain(): TickedPlots {
    if (numbers == null && places == null) throw invalid("numbers")
    return TickedPlots(numbers.orEmpty().toSet(), places?.toSet())
}

/** The outlines and shapes that the user accepts as the land: at least 1. */
internal fun ApiAcceptOutlines.toDomain(): TickedPlots {
    if (numbers.isEmpty() && places.isNullOrEmpty()) throw invalid("numbers")
    return TickedPlots(numbers.toSet(), places?.toSet())
}

private fun ApiMapArea.toMapArea() =
    mapAreaOf(Position(west, south), Position(east, north), leftOut != false, field = "selection.mapArea")

/** The rectangle between 2 corners. 1 whose south edge lies north of its north edge is invalid input in [field]. */
internal fun mapAreaOf(
    southWest: Position,
    northEast: Position,
    leftOut: Boolean,
    field: String,
): Selection.MapArea {
    if (southWest.latitude > northEast.latitude) throw invalid(field)
    return Selection.MapArea(southWest, northEast, leftOut)
}

/** Runs what a request asks of the shapes in [field]. A place that the draft does not have is invalid input. */
internal fun <T> onSelected(
    field: String = "selection.places",
    change: () -> T,
): T =
    try {
        change()
    } catch (e: UnknownShape) {
        throw invalid(field).initCause(e)
    }
