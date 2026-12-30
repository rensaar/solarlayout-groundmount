package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.Polygon
import org.locationtech.jts.geom.util.GeometryFixer
import org.locationtech.jts.operation.buffer.BufferOp
import org.locationtech.jts.operation.buffer.BufferParameters

/** The plots of a site taken together, measured on 1 plane centred on them (ADR 041). */
internal class Land(
    plots: List<AreaShape>,
) {
    /** The centre of the land, with land that plots share counted once. */
    val centroid: Position
    val plane: LocalPlane
    private val plots: List<Polygon>

    /** To measure the land along its outer edge. */
    private val measured: JoinedPlots

    /** To draw its outer edge, with each corner where the plots have it. */
    private val drawn: JoinedPlots

    init {
        require(plots.isNotEmpty()) { "A site has at least 1 plot" }
        val rough = LocalPlane.centredOn(plots)
        centroid = rough.positionOf(union(plots.map(rough::polygonOf)).centroid.coordinate)
        plane = LocalPlane(centroid)
        this.plots = plots.map(plane::polygonOf)
        measured = JoinedPlots(this.plots, Overlay.OnGrid)
        drawn = JoinedPlots(this.plots, Overlay.Exact)
    }

    /** The land inside the plots, without holes. Land that plots share counts once. */
    val area get() = Area(drawn.together.area)

    /** The length of the outer edge. */
    val perimeter get() = Length(polygonsIn(measured.land).sumOf { it.exteriorRing.length })

    /**
     * The land as the outer edge joins it: each piece further than 1 m from
     * the others apart, with its holes. On rare land the exact way loses a
     * plot, or gives land that crosses itself. The way that measures is then
     * taken.
     */
    val pieces: List<Polygon> by lazy { polygonsIn(drawnWhole() ?: measured.land) }

    /** The areas alone do not tell it: the gaps that were filled can be larger than the plot that is lost. */
    private fun drawnWhole(): Geometry? =
        drawn.takeIf { it.isSound }?.land?.takeIf { land ->
            polygonsIn(Overlay.OnGrid.without(drawn.together, land)).all { it.area <= TOUCH * it.length }
        }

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
        val inside = measured.land.grown(-least.metres)
        return Overlay.OnGrid.shared(if (larger.isEmpty()) inside else inside.outside(larger), measured.together)
    }

    private fun Geometry.outside(larger: List<Pair<Polygon, Length>>) =
        Overlay.OnGrid.without(this, OuterEdge(measured.land, measured.together).setbacksOf(larger))

    internal companion object {
        /** Plots up to this far apart count as joined, in metres. */
        const val JOIN = 1.0

        /** Edges this close touch, in metres: far above rounding, far below the land data. */
        const val TOUCH = 0.001

        /**
         * [JOIN] with room for rounding, so that plots drawn exactly 1 m apart always join. Without it, rounding
         * decides for each gap, and for the same gap differently on another plane.
         */
        const val JOINED_UP_TO = JOIN + TOUCH

        /**
         * How far from the edge of its plot the outer edge can lie, in metres. Widening
         * and narrowing each leave out a nearly straight corner, which JTS lets
         * be a hundredth of the distance. That makes 1 cm, and [TOUCH] on top.
         */
        const val MOVED = JOIN * BufferParameters.DEFAULT_SIMPLIFY_FACTOR + TOUCH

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

internal fun union(polygons: Collection<Geometry>): Geometry = Overlay.Exact.union(polygons)

/** What is left of this shape outside [other]. */
internal fun Geometry.without(other: Geometry): Geometry = Overlay.Exact.without(this, other)

/**
 * Round corners, drawn finely enough to be within 2 mm of a true arc at 5 m. The
 * shape is not simplified first: JTS would do so by a hundredth of the distance,
 * and then widens a line that ends in a small hook on 1 side only.
 */
private val ROUND = BufferParameters(ARC_SEGMENTS).apply { simplifyFactor = 0.0 }
private const val ARC_SEGMENTS = 32

/**
 * This shape widened by [metres] on each side, or narrowed when negative. On rare
 * land JTS gives an outline that crosses itself by rounding, which no overlay
 * takes, so that is mended.
 */
internal fun Geometry.grown(
    metres: Double,
    corners: BufferParameters = ROUND,
): Geometry = BufferOp.bufferOp(this, metres, corners).sound()

/**
 * This shape, mended when its outline crosses itself. JTS may then leave a line
 * beside the areas. It is no land, and no overlay takes such a mix.
 */
internal fun Geometry.sound(): Geometry =
    if (isValid) this else LocalPlane.GEOMETRY.createMultiPolygon(polygonsIn(GeometryFixer.fix(this)).toTypedArray())
