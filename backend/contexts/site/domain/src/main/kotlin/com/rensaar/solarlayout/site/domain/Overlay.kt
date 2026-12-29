package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.Geometry
import org.locationtech.jts.geom.PrecisionModel
import org.locationtech.jts.geom.TopologyException
import org.locationtech.jts.geom.util.GeometryFixer
import org.locationtech.jts.operation.overlayng.OverlayNG
import org.locationtech.jts.operation.overlayng.OverlayNGRobust
import org.locationtech.jts.operation.overlayng.UnaryUnionNG

/** How areas are laid over each other. */
internal sealed class Overlay {
    /** The land of these [areas] together. Land that they share counts once. */
    fun union(areas: Collection<Geometry>): Geometry = areasOf(joined(areas))

    /** What is left of [one] outside the [other]. */
    fun without(
        one: Geometry,
        other: Geometry,
    ) = areasOf(cut(one, other, OverlayNG.DIFFERENCE))

    /** The land that both have. */
    fun shared(
        one: Geometry,
        other: Geometry,
    ) = areasOf(cut(one, other, OverlayNG.INTERSECTION))

    /** How long the part of this [line] is that lies inside the [land], or along it when that is a line too. */
    fun lengthIn(
        line: Geometry,
        land: Geometry,
    ) = cut(line, land, OverlayNG.INTERSECTION).length

    protected abstract fun joined(areas: Collection<Geometry>): Geometry

    protected abstract fun cut(
        one: Geometry,
        other: Geometry,
        operation: Int,
    ): Geometry

    /**
     * The areas in what JTS [made]. It adds a line where 2 areas only touch, or
     * are too thin to be an area. It is no land, and JTS refuses such a mix in
     * the next step.
     */
    private fun areasOf(made: Geometry): Geometry =
        LocalPlane.GEOMETRY.createMultiPolygon(polygonsIn(made).toTypedArray())

    /**
     * Each corner stays where it is. Where edges differ by rounding only, JTS
     * can take a whole plot for a gap without a word, or fail. When it fails,
     * the grid takes over.
     */
    data object Exact : Overlay() {
        public override fun joined(areas: Collection<Geometry>): Geometry =
            unlessItFails({ OverlayNGRobust.union(areas, LocalPlane.GEOMETRY) }) { OnGrid.joined(areas) }

        public override fun cut(
            one: Geometry,
            other: Geometry,
            operation: Int,
        ): Geometry =
            unlessItFails({ OverlayNGRobust.overlay(one, other, operation) }) { OnGrid.cut(one, other, operation) }
    }

    /**
     * Each corner moves to a grid of 0.1 mm, where edges that differ by rounding
     * become the same. So nothing is lost. It is for what is measured, and not
     * for an outline that is saved: a later import knows that by its corners
     * (A106), and plots that touch at 1 corner only come out apart.
     *
     * An outline that crosses itself by rounding on this plane makes it fail,
     * and is then mended first.
     */
    data object OnGrid : Overlay() {
        private const val PARTS_OF_A_METRE = 10_000.0
        private val grid = PrecisionModel(PARTS_OF_A_METRE)

        public override fun joined(areas: Collection<Geometry>): Geometry =
            unlessItFails({ UnaryUnionNG.union(areas, LocalPlane.GEOMETRY, grid) }) {
                UnaryUnionNG.union(areas.map(::mended), LocalPlane.GEOMETRY, grid)
            }

        public override fun cut(
            one: Geometry,
            other: Geometry,
            operation: Int,
        ): Geometry =
            unlessItFails({ OverlayNG.overlay(one, other, operation, grid) }) {
                OverlayNG.overlay(mended(one), mended(other), operation, grid)
            }
    }

    private companion object {
        fun mended(shape: Geometry): Geometry = if (shape.isValid) shape else GeometryFixer.fix(shape)

        fun unlessItFails(
            overlay: () -> Geometry,
            otherwise: () -> Geometry,
        ): Geometry =
            try {
                overlay()
            } catch (_: TopologyException) {
                otherwise()
            }
    }
}
