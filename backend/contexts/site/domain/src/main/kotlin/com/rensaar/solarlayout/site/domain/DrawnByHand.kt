package com.rensaar.solarlayout.site.domain

import org.locationtech.jts.geom.CoordinateArrays

/** Where an obstacle came from (A81). A matched one whose shape comes from a new file counts as from a file (A90). */
enum class Origin { FILE, BY_HAND }

/** Why a shape drawn by hand cannot be used (A86, A87). */
enum class DrawnShapeProblem {
    /** The type is not drawn in this form. */
    NOT_DRAWN_SO,

    /** A line needs 2 different points. */
    TOO_FEW_POINTS,

    /** An area needs 3 different corners that are not on 1 line. */
    TOO_FEW_CORNERS,

    /** 2 of the lines that the person drew cross or touch. */
    CROSSES_ITSELF,

    /** Only the line that closes the area crosses another, which the next corner can put right. */
    CLOSING_LINE_CROSSES,
}

/** 1 way to draw a type by hand, with the facts that a new obstacle of it [starts] with. */
data class WayToDraw(
    val form: Form,
    val starts: DraftFacts,
)

/** The ways to draw this type by hand, the usual one first. They are fewer than what a file may hold (A86, A95). */
val ObstacleKind.waysToDraw: List<WayToDraw> get() = formsDrawn.map { WayToDraw(it, startsAs(it)) }

private val ObstacleKind.formsDrawn: List<Form>
    get() =
        when (this) {
            ObstacleKind.TREE -> listOf(Form.POINT, Form.AREA)
            ObstacleKind.BUILDING, ObstacleKind.WATER_BODY -> listOf(Form.AREA)
            ObstacleKind.STREAM, ObstacleKind.CANAL, ObstacleKind.ROAD -> listOf(Form.LINE, Form.AREA)
            ObstacleKind.TRANSMISSION_LINE -> listOf(Form.LINE)
            ObstacleKind.OTHER -> listOf(Form.POINT, Form.LINE, Form.AREA)
        }

/** Why [shape] cannot be drawn by hand as an obstacle of this type, or null when it can. Nothing is repaired (A87). */
fun ObstacleKind.problemOf(shape: Shape): DrawnShapeProblem? =
    if (shape.form in formsDrawn) shape.problemAsDrawn() else DrawnShapeProblem.NOT_DRAWN_SO

/** Why this shape is not valid from the start, whatever it is drawn for. A line may cross itself. */
internal fun Shape.problemAsDrawn(): DrawnShapeProblem? =
    when (this) {
        is PointShape -> null
        is LineShape -> DrawnShapeProblem.TOO_FEW_POINTS.takeIf { positions.toSet().size < 2 }
        is AreaShape -> problemAsDrawnArea()
    }

/**
 * Asks what [BoundaryCheck] asks first of an area from a file, and stops
 * there, because nothing is repaired. JTS then says whether the lines cross
 * without the closing one. Both look for crossings with an index, and stop at
 * the first.
 */
private fun AreaShape.problemAsDrawnArea(): DrawnShapeProblem? {
    val plane = LocalPlane.centredOn(listOf(this))
    return when {
        plane.hasTooFewCorners(this) -> DrawnShapeProblem.TOO_FEW_CORNERS
        plane.polygonOf(this).isValid -> null
        plane.crossesBeforeClosing(this) -> DrawnShapeProblem.CROSSES_ITSELF
        else -> DrawnShapeProblem.CLOSING_LINE_CROSSES
    }
}

private fun LocalPlane.crossesBeforeClosing(area: AreaShape): Boolean {
    val corners =
        area.outer
            .dropLast(1)
            .map(::pointOf)
            .toTypedArray()
    return !LocalPlane.GEOMETRY.createLineString(CoordinateArrays.removeRepeatedPoints(corners)).isSimple
}
