package com.rensaar.solarlayout.site.domain

/**
 * The boundaries that the [points] of a file draw, when their names say the
 * order: the same word with running numbers, such as "bw", "bw1" and "bw2".
 * A number may be missing, but a repeated 1 leaves the order open.
 * 1 is an outline when it does not cross itself and its closing edge is no
 * longer than its longest step, so that the walk ends where it began.
 */
internal fun outlinesOfPoints(points: List<DraftShape>): List<Outline> =
    points
        .mapNotNull { point -> point.name?.let(::numbered)?.let { (word, number) -> Triple(word, number, point) } }
        .groupBy({ (word) -> word }, { (_, number, point) -> number to point })
        .values
        .mapNotNull { run -> outlineOf(run.sortedBy { (number) -> number }) }

/** A name as its word and its number, which is 0 when it has none: the first point often has only the word. */
private fun numbered(name: String): Pair<String, Int>? {
    val (word, digits) = checkNotNull(NUMBERED.matchEntire(name.trim().lowercase())).destructured
    val number = if (digits.isEmpty()) 0 else digits.toIntOrNull()
    return number?.takeIf { word.isNotBlank() }?.let { word.trimEnd() to it }
}

private val NUMBERED = Regex("""(.*?)(\d*)""", RegexOption.DOT_MATCHES_ALL)

private fun outlineOf(run: List<Pair<Int, DraftShape>>): Outline? {
    val points = run.map { (_, point) -> point }
    val corners = points.flatMap { it.uploaded.positions }
    val isInOrder = run.distinctBy { (number) -> number }.size == run.size
    if (!isInOrder || corners.toSet().size < SiteImport.FEWEST_POINTS_TO_JOIN) return null
    val drawn = AreaShape(corners + corners.first())
    return Outline(null, points.first().folder, points.map { it.place }, drawn, isArea = true, shape = drawn)
        .takeIf { BoundaryCheck(drawn).defects.isEmpty() && endsWhereItBegan(drawn) }
}

private fun endsWhereItBegan(drawn: AreaShape): Boolean {
    val plane = LocalPlane.centredOn(listOf(drawn))
    val steps = drawn.outer.map(plane::pointOf).zipWithNext { one, next -> one.distance(next) }
    return steps.last() <= steps.dropLast(1).max()
}
