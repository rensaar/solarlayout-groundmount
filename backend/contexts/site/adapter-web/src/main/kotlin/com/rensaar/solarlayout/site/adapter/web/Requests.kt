package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.adapter.web.api.ResolveDefect
import com.rensaar.solarlayout.site.application.DraftRef
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PlotId
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.web.Cursors
import com.rensaar.solarlayout.web.ETags
import java.util.UUID
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleDescription as ApiObstacleDescription

// What the requests of contracts/site.yaml ask for, as the use cases take it.
// The names of the enum values are the same on both sides.

internal fun draftRef(
    importId: String,
    ifMatch: String,
) = DraftRef(SiteImportId.parse(importId), ETags.versionIn(ifMatch))

/** The plot or obstacle with this [id], which its prefix tells apart. */
internal fun landIdOf(id: String): LandId =
    if (id.startsWith("${PlotId.prefix}_")) PlotId.parse(id) else ObstacleId.parse(id)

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
        canopyWidth = canopyWidth?.let { Length(it.value) },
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
