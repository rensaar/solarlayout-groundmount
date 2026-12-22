package com.rensaar.solarlayout.site.domain

/** A place on the earth in WGS 84, in degrees, as read from the file without rounding (ADR 041). */
data class Position(
    val longitude: Double,
    val latitude: Double,
) {
    init {
        require(longitude in -MAX_LONGITUDE..MAX_LONGITUDE) { "No such longitude: $longitude" }
        require(latitude in -MAX_LATITUDE..MAX_LATITUDE) { "No such latitude: $latitude" }
    }

    private companion object {
        const val MAX_LONGITUDE = 180.0
        const val MAX_LATITUDE = 90.0
    }
}

/**
 * The shape of something on the land: a point, a line or an area, as a file
 * draws it. A shape from a file may have defects; a plot's never has.
 */
sealed interface Shape {
    /** Every position of the shape, in order. */
    val positions: List<Position>
    val form: Form
}

/** How a shape is drawn. */
enum class Form { POINT, LINE, AREA }

data class PointShape(
    val position: Position,
) : Shape {
    override val positions get() = listOf(position)
    override val form get() = Form.POINT
}

data class LineShape(
    override val positions: List<Position>,
) : Shape {
    override val form get() = Form.LINE

    init {
        require(positions.isNotEmpty()) { "A line has positions" }
    }
}

/** An outer boundary and its holes. A closed boundary ends on the position it starts from. */
data class AreaShape(
    val outer: List<Position>,
    val holes: List<List<Position>> = emptyList(),
) : Shape {
    init {
        require(outer.isNotEmpty() && holes.all { it.isNotEmpty() }) { "A boundary has positions" }
    }

    val boundaries: List<List<Position>> get() = listOf(outer) + holes

    override val positions get() = boundaries.flatten()
    override val form get() = Form.AREA
}
