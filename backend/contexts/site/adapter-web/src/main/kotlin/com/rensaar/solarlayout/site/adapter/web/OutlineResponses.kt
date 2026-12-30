package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.MarkOffCause
import com.rensaar.solarlayout.site.adapter.web.api.MarkedShapes
import com.rensaar.solarlayout.site.adapter.web.api.SiteSuggestion
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedObstacle
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedObstacleLineVoltage
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedOutlineArea
import com.rensaar.solarlayout.site.application.GetSiteSuggestion
import com.rensaar.solarlayout.site.application.ListSuggestedOutlines
import com.rensaar.solarlayout.site.application.MarkShapes
import com.rensaar.solarlayout.site.domain.PassedOver
import com.rensaar.solarlayout.site.domain.SuggestedOutline
import com.rensaar.solarlayout.site.adapter.web.api.PassedOver as ApiPassedOver
import com.rensaar.solarlayout.site.adapter.web.api.SuggestedOutline as ApiSuggestedOutline

// The contract's shapes of the outlines that a draft suggests, and of what
// marking passed over (contracts/site.yaml).

internal fun ListSuggestedOutlines.Item.toResponse() =
    ApiSuggestedOutline(
        number = number,
        folder = outline.folder,
        joinedFrom = if (outline.isJoined) outline.places else emptyList(),
        area = SuggestedOutlineArea(outline.area.squareMetres, SuggestedOutlineArea.Unit.M2),
        accepted = isAccepted,
        inside = inside.ifEmpty { null },
        geometry = shape.toGeometry(),
        place = place,
        name = name,
    )

private fun GetSiteSuggestion.Result.numberOf(outline: SuggestedOutline) = import.suggestedOutlines.indexOf(outline) + 1

internal fun GetSiteSuggestion.Result.toResponse(): SiteSuggestion {
    val geometry = import.shapes.associate { it.place to it.shape }
    return SiteSuggestion(
        outlines = suggestion.outlines.map(::numberOf),
        chosen = chosen.map(::numberOf),
        obstacles =
            suggestion.obstacles.map {
                SuggestedObstacle(
                    place = it.place,
                    name = it.name,
                    type = it.type.toResponse(),
                    geometry = geometry.getValue(it.place).toGeometry(),
                    lineVoltage =
                        it.type.lineVoltage?.let { voltage ->
                            SuggestedObstacleLineVoltage(voltage.volts, SuggestedObstacleLineVoltage.Unit.V)
                        },
                    voltageToCheck = it.voltageToCheck?.toResponse(),
                )
            },
    )
}

internal fun MarkShapes.Result.toResponse() = MarkedShapes(review.toResponse(), passedOver.map { it.toResponse() })

internal fun PassedOver.toResponse() = ApiPassedOver(MarkOffCause.valueOf(cause.name), count)
