package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.adapter.web.api.ChangeCounts
import com.rensaar.solarlayout.site.adapter.web.api.MatchDistance
import com.rensaar.solarlayout.site.adapter.web.api.SiteChange
import com.rensaar.solarlayout.site.adapter.web.api.SiteChangeAreaAfter
import com.rensaar.solarlayout.site.adapter.web.api.SiteChangeAreaBefore
import com.rensaar.solarlayout.site.domain.Change
import com.rensaar.solarlayout.site.domain.ChangeKind
import com.rensaar.solarlayout.site.domain.ChangedSetback
import com.rensaar.solarlayout.site.domain.Match
import com.rensaar.solarlayout.site.adapter.web.api.ChangeKind as ApiChangeKind
import com.rensaar.solarlayout.site.adapter.web.api.Correction as ApiCorrection
import com.rensaar.solarlayout.site.adapter.web.api.Match as ApiMatch

// The contract's shapes of what an import changes against the revision it
// started from (contracts/site.yaml).

/**
 * The match, with how much of its plot or obstacle the shape covers, or for
 * a line or a point how far the shape lies from it, when that is known.
 */
internal fun Match.toResponse(
    overlap: Double?,
    distance: Length?,
) = ApiMatch(
    id.toString(),
    overlap,
    distance?.let { MatchDistance(it.metres, MatchDistance.Unit.M) },
)

internal fun List<Change>.counts(plotSetback: ChangedSetback?): ChangeCounts {
    val byKind = groupingBy { it.kind }.eachCount()
    return ChangeCounts(
        added = byKind[ChangeKind.ADDED] ?: 0,
        removed = byKind[ChangeKind.REMOVED] ?: 0,
        corrected = byKind[ChangeKind.CORRECTED] ?: 0,
        unchanged = byKind[ChangeKind.UNCHANGED] ?: 0,
        plotSetback = plotSetback?.toResponse(),
    )
}

internal fun Change.toResponse() =
    SiteChange(
        kind = ApiChangeKind.valueOf(kind.name),
        mark = mark.toResponse(),
        corrected = corrected.sorted().map { ApiCorrection.valueOf(it.name) },
        name = name,
        id = id?.toString(),
        place = place,
        areaBefore = areaBefore?.let { SiteChangeAreaBefore(it.squareMetres, SiteChangeAreaBefore.Unit.M2) },
        areaAfter = areaAfter?.let { SiteChangeAreaAfter(it.squareMetres, SiteChangeAreaAfter.Unit.M2) },
        dropped = true.takeIf { isDropped },
    )
