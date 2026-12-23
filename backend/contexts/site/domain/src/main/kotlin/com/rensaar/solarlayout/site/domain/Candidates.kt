package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Envelope
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.index.strtree.STRtree

/** A [draft] shape on the plane, which may be a plot or an obstacle of the current revision. */
internal class Candidate(
    val draft: DraftShape,
    plane: LocalPlane,
) {
    val place = draft.place

    /** The area it would have as a plot, which for a line is the boundary it draws. */
    val area by lazy { draft.markedAs(Mark.PLOT).plotShape }
    val polygon: Polygon? by lazy { area?.let(plane::polygonOf) }
    val extent = Envelope().apply { draft.shape.positions.forEach { expandToInclude(plane.pointOf(it)) } }

    /** Whether it can be a plot or an obstacle, and nobody has marked it as something else (Q56). */
    fun mayBe(mark: Mark) = (draft.mark == null || draft.mark == mark) && draft.cannotBe(mark) == null

    /** False for a shape a quarter of the earth away, which has no place on the plane. */
    val isOnPlane get() = extent.diameter.isFinite()
}

/** The candidates, found by where they lie. */
internal class Candidates(
    all: List<Candidate>,
    private val current: SiteRevision,
    private val plane: LocalPlane,
) {
    private val index = STRtree().apply { all.forEach { insert(it.extent, it) } }

    fun near(
        id: LandId,
        metres: Double,
    ): List<Candidate> {
        val extent = Envelope()
        current.shapeOf(id).positions.forEach { extent.expandToInclude(plane.pointOf(it)) }
        extent.expandBy(metres)
        return index.query(extent).map { it as Candidate }.sortedBy { it.place }
    }
}
