package com.rensaar.solarlayout.site.domain

/**
 * The default [names] that no shape has yet, for 1 change. It goes on from
 * the last number it gave, so naming many shapes grows with their number and
 * with the names already [taken].
 */
internal class FreeNames(
    private val names: DefaultNames,
    private val taken: Set<String>,
) {
    private val nextNumbers = mutableMapOf<Mark, Int>()

    /** The next default name for [use], from "Plot 1", that is not taken. It is not given again. */
    fun next(use: Mark): String {
        var number = nextNumbers[use] ?: 1
        var name = names.nameOf(use, number)
        while (name in taken) name = names.nameOf(use, ++number)
        nextNumbers[use] = number + 1
        return name
    }
}

/** The default [names] that none of these shapes has yet. */
internal fun List<DraftShape>.freeNames(names: DefaultNames) = FreeNames(names, mapNotNull { it.name }.toSet())
