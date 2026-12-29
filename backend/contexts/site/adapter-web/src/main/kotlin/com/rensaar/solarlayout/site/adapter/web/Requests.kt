package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.adapter.web.api.ResolveDefect
import com.rensaar.solarlayout.site.application.DraftRef
import com.rensaar.solarlayout.site.domain.GivenSetback
import com.rensaar.solarlayout.site.domain.LandId
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleId
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PlotId
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.web.ETags
import com.rensaar.solarlayout.site.adapter.web.api.GivenSetback as ApiGivenSetback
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

internal fun ApiGivenSetback.toGiven() = GivenSetback(distance?.let { Length(it.value) })

internal fun invalid(field: String) = InvalidInput(listOf(Violation(field, ViolationCode.INVALID)))
