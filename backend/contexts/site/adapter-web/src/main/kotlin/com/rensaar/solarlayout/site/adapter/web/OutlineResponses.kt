package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.MarkOffCause
import com.rensaar.solarlayout.site.adapter.web.api.MarkedShapes
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedOutlineArea
import com.rensaar.solarlayout.site.application.ListSuggestedOutlines
import com.rensaar.solarlayout.site.application.MarkShapes
import com.rensaar.solarlayout.site.domain.ShapesInside
import com.rensaar.solarlayout.site.adapter.web.api.OutlineMatch as ApiOutlineMatch
import com.rensaar.solarlayout.site.adapter.web.api.PassedOver as ApiPassedOver
import com.rensaar.solarlayout.site.adapter.web.api.ShapesInside as ApiShapesInside
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedOutline as ApiSuggestedOutline

// The contract's shapes of the outlines that a draft suggests, of what lies
// inside its plots, and of what marking passed over (contracts/site.yaml).

internal fun ListSuggestedOutlines.Item.toResponse() =
    ApiSuggestedOutline(
        number = number,
        folder = outline.folder,
        joinedFrom = if (outline.isJoined) outline.places else emptyList(),
        area = SuggestedOutlineArea(outline.area.squareMetres, SuggestedOutlineArea.Unit.M2),
        accepted = isAccepted,
        geometry = shape.toGeometry(),
        place = place,
        name = name,
        match = match?.let { ApiOutlineMatch(it.id.toString(), it.name, it.isPiece, it.shapeChanged) },
    )

internal fun ShapesInside.toResponse() = ApiShapesInside(place, points, lines, areas, name)

internal fun MarkShapes.Result.toResponse() =
    MarkedShapes(review.toResponse(), passedOver.map { ApiPassedOver(MarkOffCause.valueOf(it.cause.name), it.count) })
