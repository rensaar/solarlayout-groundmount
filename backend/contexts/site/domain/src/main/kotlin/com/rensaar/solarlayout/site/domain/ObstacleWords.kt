package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Voltage

/** 1 row of the published word list: what a shape is when its name starts or ends with [word] (Q83). */
data class ObstacleWord(
    val word: String,
    val kind: ObstacleKind,
)

/** The published word list, which says what a name such as "TL132" or "Farm house" stands for (Q83, Q85). */
class ObstacleWords(
    words: List<ObstacleWord>,
) {
    /** The longest first, because "ht line" says more than "ht". */
    private val words = words.map { it.copy(word = it.word.lowercase()) }.sortedByDescending { it.word.length }

    /**
     * The type that [name] stands for, or null when it says none. It starts or
     * ends with a listed word, and the start comes first. Case does not
     * matter. Beside the word is nothing, a number, a space, a bracket, a
     * hyphen or an underscore, so "pondicherry" is no pond. Without a word, a
     * voltage with its unit says that it is a transmission line (A67).
     */
    fun typeOf(name: String): ObstacleType? {
        val said = name.trim().lowercase()
        val voltages = NamedVoltages(said)
        val found = atStart(said) ?: atEnd(voltages.rest)
        return when {
            found == null -> ObstacleKind.TRANSMISSION_LINE.takeIf { voltages.areGiven }
            else -> found.kind
        }?.let { kind ->
            val isLine = kind == ObstacleKind.TRANSMISSION_LINE
            ObstacleType.of(kind, if (isLine) voltages.only ?: found?.after?.let(::voltageAfterWord) else null)
        }
    }

    /**
     * Whether a shape with this [name] is no land. Only a word at the start
     * says so: "Plot near the canal" may be land, and land that is not
     * suggested is lost without a word (A74).
     */
    internal fun nameNoLand(name: String?) = name != null && atStart(name.trim().lowercase()) != null

    /** Whether this [outline] is named as an obstacle, such as a pond. */
    internal fun nameObstacle(outline: SuggestedOutline) = outline.name?.let(::typeOf) != null

    private fun atStart(said: String): FoundWord? =
        words
            .firstOrNull { (word) -> said.startsWith(word) && isBeside(said.getOrNull(word.length)) }
            ?.let { (word, kind) -> FoundWord(kind, after = said.removePrefix(word)) }

    private fun atEnd(said: String): FoundWord? {
        // Google Earth calls a line that nobody named "Untitled Path", which makes it no road.
        if (said.startsWith(NOT_NAMED)) return null
        val name = said.trimEnd(::isBeside)
        return words
            .firstOrNull { (word) -> name.endsWith(word) && isBeside(name.getOrNull(name.length - word.length - 1)) }
            ?.let { (_, kind) -> FoundWord(kind, after = said.removePrefix(name)) }
    }

    /** Whether this is what may stand [beside] a word, and not a part of a longer one. */
    private fun isBeside(beside: Char?) =
        beside == null || beside.isDigit() || beside.isWhitespace() || beside in BESIDE_A_WORD

    /** The number right after the word. A small one counts the lines of a file, and says no voltage. */
    private fun voltageAfterWord(rest: String): Voltage? =
        NUMBER
            .matchAt(rest, 0)
            ?.let { it.groupValues[1].toDouble() }
            ?.takeIf { it >= SMALLEST_VOLTAGE_KV }
            ?.let(::kilovolts)

    private class FoundWord(
        val kind: ObstacleKind,
        /** What the name says after it. */
        val after: String,
    )

    private companion object {
        const val BESIDE_A_WORD = "()[]-_"
        const val NOT_NAMED = "untitled"
        val NUMBER = Regex("""[\s()\[\]_-]*(\d+(?:\.\d+)?)""")

        /** The lowest voltage that a number without a unit is taken to say, in kV. Below it, it is the line's own. */
        const val SMALLEST_VOLTAGE_KV = 11.0
    }
}

/** The voltages that a name gives with their unit, such as "33 kV" (A68). */
private class NamedVoltages(
    said: String,
) {
    private val found = WITH_UNIT.findAll(said).toList()
    private val values = found.map { it.groupValues[2].toDouble() }.filter { it > 0 }.distinct()

    val areGiven get() = values.isNotEmpty()

    /** The voltage; null when there is none, or more than 1, as in "132/33 kV". */
    val only: Voltage? = values.singleOrNull()?.takeIf { found.all { it.groupValues[1].isEmpty() } }?.let(::kilovolts)

    /** The name without them. */
    val rest = said.replace(WITH_UNIT, " ")

    private companion object {
        val WITH_UNIT = Regex("""(\d\s*/\s*)?(\d+(?:\.\d+)?)\s*kv(?!\p{L})""")
    }
}

private fun kilovolts(value: Double) = Voltage(value * VOLTS_PER_KV)

private const val VOLTS_PER_KV = 1_000.0
