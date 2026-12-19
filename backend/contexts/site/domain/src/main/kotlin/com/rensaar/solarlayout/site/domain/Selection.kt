package com.rensaar.solarlayout.site.domain

/** Which draft shapes a change is for. */
sealed interface Selection {
    fun selects(shape: DraftShape): Boolean

    /** The shapes at these [places]. */
    data class Places(
        val places: Set<Int>,
    ) : Selection {
        constructor(vararg places: Int) : this(places.toSet())

        override fun selects(shape: DraftShape): Boolean = shape.place in places
    }

    /** Each shape in a folder, and in the folders inside it. */
    data class Folder(
        val path: List<String>,
    ) : Selection {
        override fun selects(shape: DraftShape): Boolean = shape.folder.take(path.size) == path
    }

    /**
     * Each shape that the map shows and that lies wholly inside a rectangle
     * on it. Without [leftOut], the map hides the shapes left out.
     */
    data class MapArea(
        val southWest: Position,
        val northEast: Position,
        val leftOut: Boolean = true,
    ) : Selection {
        override fun selects(shape: DraftShape): Boolean =
            (leftOut || shape.mark != Mark.LEFT_OUT) && shape.uploaded.positions.all(::contains)

        private fun contains(position: Position) =
            position.latitude in southWest.latitude..northEast.latitude && isBetween(position.longitude)

        /** A rectangle whose west edge lies east of its east edge crosses the 180th meridian. */
        private fun isBetween(longitude: Double) =
            if (southWest.longitude <= northEast.longitude) {
                longitude in southWest.longitude..northEast.longitude
            } else {
                longitude >= southWest.longitude || longitude <= northEast.longitude
            }
    }

    /** Each shape whose name starts with these letters, as a surveyor names the points of 1 plot. */
    data class NameStart(
        val start: String,
    ) : Selection {
        override fun selects(shape: DraftShape): Boolean = shape.name.orEmpty().startsWith(start)
    }
}
