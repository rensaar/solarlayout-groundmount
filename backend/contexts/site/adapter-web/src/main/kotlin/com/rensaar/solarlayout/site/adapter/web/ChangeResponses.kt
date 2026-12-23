package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.adapter.web.api.ChangeCounts
import com.rensaar.solarlayout.site.adapter.web.api.MatchDistance
import com.rensaar.solarlayout.site.adapter.web.api.PieceArea
import com.rensaar.solarlayout.site.adapter.web.api.SiteChange
import com.rensaar.solarlayout.site.adapter.web.api.SiteChangeAreaAfter
import com.rensaar.solarlayout.site.adapter.web.api.SiteChangeAreaBefore
import com.rensaar.solarlayout.site.domain.Change
import com.rensaar.solarlayout.site.domain.ChangeKind
import com.rensaar.solarlayout.site.domain.Match
import com.rensaar.solarlayout.site.domain.Piece
import com.rensaar.solarlayout.site.domain.SplitPlot
import org.springframework.core.convert.converter.Converter
import org.springframework.stereotype.Component
import com.rensaar.solarlayout.site.adapter.web.api.ChangeKind as ApiChangeKind
import com.rensaar.solarlayout.site.adapter.web.api.Correction as ApiCorrection
import com.rensaar.solarlayout.site.adapter.web.api.Match as ApiMatch
import com.rensaar.solarlayout.site.adapter.web.api.Piece as ApiPiece
import com.rensaar.solarlayout.site.adapter.web.api.SplitPlot as ApiSplitPlot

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

internal fun List<Change>.counts(): ChangeCounts {
    val byKind = groupingBy { it.kind }.eachCount()
    return ChangeCounts(
        added = byKind[ChangeKind.ADDED] ?: 0,
        removed = byKind[ChangeKind.REMOVED] ?: 0,
        corrected = byKind[ChangeKind.CORRECTED] ?: 0,
        unchanged = byKind[ChangeKind.UNCHANGED] ?: 0,
    )
}

internal fun SplitPlot.toResponse() = ApiSplitPlot(id.toString(), name, pieces.map { it.toResponse() })

private fun Piece.toResponse() =
    ApiPiece(
        place = place,
        area = PieceArea(area.squareMetres, PieceArea.Unit.M2),
        share = share,
        matched = isMatched,
        name = name,
        mark = mark?.toResponse(),
    )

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

/** Reads the `kind` query parameter of the changes list in the contract's form, such as `removed`. */
@Component
class ChangeKindConverter : Converter<String, ApiChangeKind> {
    override fun convert(source: String): ApiChangeKind = ApiChangeKind.forValue(source)
}
