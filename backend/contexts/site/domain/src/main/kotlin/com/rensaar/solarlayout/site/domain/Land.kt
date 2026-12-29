package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.operation.buffer.BufferOp
import org.locationtech.jts.operation.buffer.BufferParameters
import org.locationtech.jts.operation.overlayng.OverlayNG
import org.locationtech.jts.operation.overlayng.OverlayNGRobust

/** The plots of a site taken together, measured on 1 plane centred on them (ADR 041). */
internal class Land(
    plots: List<AreaShape>,
) {
    /** The centre of the land, with land that plots share counted once. */
    val centroid: Position
    val plane: LocalPlane
    private val plots: List<Polygon>
    private val together: Geometry

    init {
        require(plots.isNotEmpty()) { "A site has at least 1 plot" }
        val rough = LocalPlane.centredOn(plots)
        centroid = rough.positionOf(union(plots.map(rough::polygonOf)).centroid.coordinate)
        plane = LocalPlane(centroid)
        this.plots = plots.map(plane::polygonOf)
        together = union(this.plots)
    }

    /** The land inside the plots, without holes. Land that plots share counts once. */
    val area get() = Area(together.area)

    /**
     * The length of the outer edge. The cuts of [joined] can leave slivers,
     * which have an edge but no land. So each slot is cut a little wide here,
     * and the plots laid over it. [joined] itself keeps its corners, because
     * a later import knows an unchanged outline by them (A106).
     */
    val perimeter: Length
        get() {
            val cut = union(slots.map { it.grown(OVERLAP, MITRED) })
            val edge = union(listOf(filled.without(cut), together))
            return Length(polygonsIn(edge).sumOf { it.exteriorRing.length })
        }

    /** The land as the outer edge joins it: each piece further than 1 m from the others apart, with its holes. */
    val pieces: List<Polygon> get() = polygonsIn(joined)

    /**
     * Whether the land in this [hole] is a gap that the drawing left: at most
     * 1 m wide on average, which is its area over half the length of its edge
     * (Q43, A51). A wedge between plots may be wider than that at 1 end.
     */
    fun isGap(hole: List<Position>): Boolean {
        val enclosed = plane.polygonOf(AreaShape(hole))
        return enclosed.area <= JOIN * enclosed.exteriorRing.length / 2
    }

    /**
     * The land outside the setback of each plot, which are the [distances] in
     * the order of the plots. A setback is kept from the plot's part of the
     * outer edge and from its holes, whoever's land lies there (A129, A132).
     * It is never land between plots.
     *
     * The least setback applies to the whole edge, so it is cut in 1 step. Only
     * a plot with a larger one is cut again ([OuterEdge]).
     */
    fun insideSetbacks(distances: List<Length>): Geometry {
        val least = distances.min()
        val larger = plots.zip(distances).filter { (_, distance) -> distance > least }
        val inside = joined.grown(-least.metres)
        val left = if (larger.isEmpty()) inside else inside.without(OuterEdge(joined, together).setbacksOf(larger))
        return areas(left, together, OverlayNG.INTERSECTION)
    }

    /**
     * The plots with the gaps of up to 1 m between them filled: its outline
     * is the outer edge. Widening and narrowing again fills them, and also
     * narrow slots inside 1 plot, which are then cut out again.
     */
    private val joined: Geometry by lazy { filled.without(union(slots)) }

    private val filled: Geometry by lazy {
        union(listOf(together.grown(JOIN / 2, MITRED).grown(-JOIN / 2, MITRED), together))
    }

    private val slots: List<Polygon> by lazy { polygonsIn(filled.without(together)).filterNot(::isBetweenPlots) }

    private fun isBetweenPlots(gap: Polygon) = plots.count { it.isWithinDistance(gap, TOUCH) } > 1

    internal companion object {
        /** Plots up to this far apart count as joined, in metres. */
        private const val JOIN = 1.0

        /** Edges this close touch, in metres: far above rounding, far below the land data. */
        const val TOUCH = 0.001

        /**
         * How far from the edge of its plot [joined] can lie, in metres. Widening
         * and narrowing each leave out a nearly straight corner, which JTS lets
         * be a hundredth of the distance. That makes 1 cm, and [TOUCH] on top.
         */
        const val MOVED = JOIN * BufferParameters.DEFAULT_SIMPLIFY_FACTOR + TOUCH

        /** How much wider a slot is cut to measure the edge, in metres: above rounding, and too little to change it. */
        private const val OVERLAP = 0.00001

        /** Corners stay sharp, so that widening and narrowing again gives the same outline. */
        val MITRED =
            BufferParameters(
                BufferParameters.DEFAULT_QUADRANT_SEGMENTS,
                BufferParameters.CAP_FLAT,
                BufferParameters.JOIN_MITRE,
                BufferParameters.DEFAULT_MITRE_LIMIT,
            )
    }
}

internal fun union(polygons: Collection<Geometry>): Geometry = OverlayNGRobust.union(polygons, LocalPlane.GEOMETRY)

/** What is left of this shape outside [other]. */
internal fun Geometry.without(other: Geometry): Geometry = areas(this, other, OverlayNG.DIFFERENCE)

/**
 * What 2 areas make. JTS adds a line where they only touch, or are too thin to
 * be an area. It is no land, and JTS refuses such a mix in the next step.
 */
private fun areas(
    one: Geometry,
    other: Geometry,
    operation: Int,
): Geometry {
    val made = OverlayNGRobust.overlay(one, other, operation)
    return LocalPlane.GEOMETRY.createMultiPolygon(polygonsIn(made).toTypedArray())
}

/**
 * Round corners, drawn finely enough to be within 2 mm of a true arc at 5 m. The
 * shape is not simplified first: JTS would do so by a hundredth of the distance,
 * and then widens a line that ends in a small hook on 1 side only.
 */
private val ROUND = BufferParameters(ARC_SEGMENTS).apply { simplifyFactor = 0.0 }
private const val ARC_SEGMENTS = 32

/** This shape widened by [metres] on each side, or narrowed when negative. */
internal fun Geometry.grown(
    metres: Double,
    corners: BufferParameters = ROUND,
): Geometry = BufferOp.bufferOp(this, metres, corners)
