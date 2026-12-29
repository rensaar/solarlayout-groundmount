package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.DraftFacts
import com.rensaar.solarlayout.site.adapter.web.api.MadeGeometry
import com.rensaar.solarlayout.site.adapter.web.api.Part
import com.rensaar.solarlayout.site.adapter.web.api.ShapeGeometry
import com.rensaar.solarlayout.site.application.ChangedFacts
import com.rensaar.solarlayout.site.application.GetDraftFacts
import com.rensaar.solarlayout.site.domain.DraftShape
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.adapter.web.api.ChangedFacts as ApiChangedFacts

// The 2 reads behind a draft's map: the geometry it started with, and the
// facts with the geometry that the import made (contracts/site.yaml).

/** The shape that the draft started with, which never changes. */
internal fun DraftShape.toGeometryResponse() = ShapeGeometry(place, uploaded.toGeometry())

/** The shapes with their facts, and the geometry that the import made of them. */
internal fun GetDraftFacts.Result.toResponse() =
    DraftFacts(
        import.version,
        import.shapes.map { it.toResponse(facts) },
        import.shapes.mapNotNull { it.madeGeometry() },
    )

/** What a change made different, with the geometry that these shapes have now. */
internal fun ChangedFacts.toResponse() =
    ApiChangedFacts(
        fromVersion,
        shapes.map { it.toResponse(facts) },
        shapes.mapNotNull { it.madeGeometry() },
        takenAway,
    )

private fun DraftShape.madeGeometry(): MadeGeometry? {
    val joined = if (joinedFrom.isEmpty()) null else uploaded.toGeometry()
    val parts = parts.map { Part(it.shape.toGeometry(), it.area.toDefectArea()) }.ifEmpty { null }
    val byHand = drawn.takeIf { origin == Origin.BY_HAND && (redrawn != null || !wasThereAtStart) }?.toGeometry()
    val made = MadeGeometry(place, joined, repaired?.toGeometry(), parts, byHand, keptLand?.toGeometry())
    return made.takeIf { listOfNotNull(it.joined, it.repaired, it.parts, it.drawn, it.keptLand).isNotEmpty() }
}
