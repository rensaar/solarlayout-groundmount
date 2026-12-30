package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.TickedPlots
import com.rensaar.solarlayout.site.domain.UnknownShape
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

/** The 1 way that a request names the plots that the user ticked. */
internal fun ApiTickedPlots.toDomain(): TickedPlots =
    listOfNotNull(
        numbers?.let { TickedPlots.Outlines(it.toSet()) },
        places?.let { TickedPlots.Shapes(it.toSet()) },
    ).singleOrNull() ?: throw invalid("numbers")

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
