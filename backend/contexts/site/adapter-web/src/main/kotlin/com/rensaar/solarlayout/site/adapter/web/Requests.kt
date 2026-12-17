package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.adapter.web.api.ConfirmMatch
import com.rensaar.solarlayout.site.adapter.web.api.ResolveDefect
import com.rensaar.solarlayout.site.application.DraftRef
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PlotId
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.UnknownShape
import com.rensaar.solarlayout.web.Cursors
import com.rensaar.solarlayout.web.ETags
import java.util.UUID
import com.rensaar.solarlayout.site.adapter.web.api.MapArea as ApiMapArea
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescription as ApiObstacleDescription
import com.rensaar.solarlayout.site.adapter.web.api.Selection as ApiSelection

// What the requests of contracts/site.yaml ask for, as the use cases take it.
// The names of the enum values are the same on both sides.

internal fun draftRef(
    importId: String,
    ifMatch: String,
) = DraftRef(SiteImportId.parse(importId), ETags.versionIn(ifMatch))

/** The plot or obstacle with this ID, which its prefix tells apart. */
internal fun ConfirmMatch.toLandId(): LandId =
    if (id.startsWith("${PlotId.prefix}_")) PlotId.parse(id) else ObstacleId.parse(id)

/** The 1 way that a request selects shapes. */
internal fun ApiSelection.toSelection(): Selection =
    listOfNotNull(
        places?.let { Selection.Places(it.toSet()) },
        folder?.let(Selection::Folder),
        mapArea?.toMapArea(),
        nameStart?.let(Selection::NameStart),
    ).singleOrNull() ?: throw invalid("selection")

private fun ApiMapArea.toMapArea(): Selection.MapArea {
    if (south > north) throw invalid("selection.mapArea")
    return Selection.MapArea(Position(west, south), Position(east, north))
}

/** Runs a change on selected shapes. A place in the selection that the draft does not have is invalid input. */
internal fun <T> onSelected(change: () -> T): T =
    try {
        change()
    } catch (e: UnknownShape) {
        throw invalid("selection.places").initCause(e)
    }

internal fun ResolveDefect.toResolution(): Resolution =
    listOfNotNull(
        closeWithStraightLine?.let { Resolution.CloseWithStraightLine },
        keepPart?.let(Resolution::KeepPart),
    ).singleOrNull() ?: throw invalid("closeWithStraightLine")

internal fun ApiObstacleDescription.toDescription() =
    ObstacleDescription(
        kind = type?.let { ObstacleKind.valueOf(it.name) },
        lineVoltage = lineVoltage?.let { Voltage(it.value) },
        lineCurrent = lineCurrent?.let { LineCurrent.valueOf(it.name) },
        height = height?.let { Length(it.value) },
        width = width?.let { Length(it.value) },
    )

/**
 * The cursor of a list in number order: the last number of the page before,
 * in the form of the other cursors.
 */
internal fun cursorOf(number: Int) = Cursors.of(UUID(0, number.toLong()))

/** The number in [cursor]. Fails as invalid input for a cursor the API did not issue. */
internal fun numberIn(cursor: String): Int {
    val id = Cursors.idIn(cursor)
    val isNumber = id.mostSignificantBits == 0L && id.leastSignificantBits in 1..Int.MAX_VALUE
    return if (isNumber) id.leastSignificantBits.toInt() else throw invalid("cursor")
}

internal fun invalid(field: String) = InvalidInput(listOf(Violation(field, ViolationCode.INVALID)))
