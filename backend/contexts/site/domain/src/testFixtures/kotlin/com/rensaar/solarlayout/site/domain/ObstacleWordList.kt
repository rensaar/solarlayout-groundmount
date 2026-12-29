package com.rensaar.solarlayout.site.domain

/** The word list as the domain expert approved it, and "tree" (interview.md, Q83). */
object ObstacleWordList {
    val words: List<ObstacleWord> =
        listOf(
            ObstacleKind.TREE to listOf("tree"),
            ObstacleKind.WATER_BODY to listOf("pond", "water", "lake", "tank"),
            ObstacleKind.STREAM to listOf("stream", "river", "nala", "nallah", "nalla"),
            ObstacleKind.CANAL to listOf("canal"),
            ObstacleKind.TRANSMISSION_LINE to listOf("tl", "ht", "ht line", "transmission line"),
            ObstacleKind.ROAD to listOf("road", "rasta", "sadak", "path"),
            ObstacleKind.BUILDING to listOf("building", "house", "room"),
            ObstacleKind.OTHER to listOf("borewell", "borwell", "bw", "obstruction"),
        ).flatMap { (kind, words) -> words.map { ObstacleWord(it, kind) } }
}
