package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Voltage

/** 1 row of the published word list: what a shape is when its name starts with [word] (Q83). */
data class ObstacleWord(
    val word: String,
    val kind: ObstacleKind,
)

/** The published word list, which says what a name such as "TL132" or "Pond 434" stands for (Q83, Q85). */
class ObstacleWords(
    words: List<ObstacleWord>,
) {
    /** The longest first, because "ht line" says more than "ht". */
    private val words = words.map { it.copy(word = it.word.lowercase()) }.sortedByDescending { it.word.length }

    /**
     * The type that [name] stands for, or null when it starts with no listed
     * word. Case does not matter. After the word comes nothing, a number, a
     * space, a bracket, a hyphen or an underscore, so "pondicherry" is no pond.
     */
    fun typeOf(name: String): ObstacleType? {
        val said = name.trim().lowercase()
        val (word, kind) = words.firstOrNull { said.startsWith(it.word) && ends(said, it.word) } ?: return null
        val voltage = if (kind == ObstacleKind.TRANSMISSION_LINE) voltageIn(said.removePrefix(word)) else null
        return ObstacleType.of(kind, voltage)
    }

    private fun ends(
        said: String,
        word: String,
    ): Boolean {
        val next = said.getOrNull(word.length) ?: return true
        return next.isDigit() || next.isWhitespace() || next in AFTER_A_WORD
    }

    /** The number right after the word. A small one counts the lines of a file, and says no voltage. */
    private fun voltageIn(rest: String): Voltage? =
        NUMBER
            .matchAt(rest, 0)
            ?.let { it.groupValues[1].toDouble() }
            ?.takeIf { it >= SMALLEST_VOLTAGE_KV }
            ?.let { Voltage(it * VOLTS_PER_KV) }

    private companion object {
        const val AFTER_A_WORD = "()[]-_"
        val NUMBER = Regex("""[\s()\[\]_-]*(\d+(?:\.\d+)?)""")

        /** The lowest voltage that a name is taken to say, in kV. Below it, the number is the line's own. */
        const val SMALLEST_VOLTAGE_KV = 11.0
        const val VOLTS_PER_KV = 1_000.0
    }

    /** Whether this [outline] is named as an obstacle, such as a pond, so that it is no land (A74). */
    internal fun nameObstacle(outline: SuggestedOutline) = outline.name?.let(::typeOf) != null
}
