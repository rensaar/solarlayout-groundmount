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
            ObstacleType.of(
                kind,
                voltages
                    .takeIf {
                        isLine
                    }?.let { if (it.areGiven) it.only else found?.after?.let(::voltageAfterWord) },
            )
        }
    }

    /**
     * Whether a shape with this [name] is no land. Only a word at the start
     * says so: "Plot near the canal" may be land, and land that is not
     * suggested is lost without a word (A74).
     */
    internal fun nameNoLand(name: String?) = name != null && atStart(name.trim().lowercase()) != null

    /** Whether this [name] stands for an obstacle, such as a pond, at its start or its end. */
    internal fun nameObstacle(name: String?) = name?.let(::typeOf) != null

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
        AFTER_WORD
            .matchAt(rest, 0)
            ?.let { NamedNumber(rest, it.groups[1]!!.range) }
            ?.takeIf { it.value >= SMALLEST_VOLTAGE_KV && !it.isInDoubt }
            ?.let { kilovolts(it.value) }

    private class FoundWord(
        val kind: ObstacleKind,
        /** What the name says after it. */
        val after: String,
    )

    private companion object {
        const val BESIDE_A_WORD = "()[]-_"
        const val NOT_NAMED = "untitled"
        val AFTER_WORD = Regex("""[\s()\[\]_-]*($NUMBER)""")
    }
}

/** The voltages that a name gives with their unit, such as "33 kV" (A68). */
private class NamedVoltages(
    said: String,
) {
    private val found = WITH_UNIT.findAll(said).map { NamedNumber(said, it.groups[1]!!.range, it.range) }.toList()
    private val given = found.filter { it.value > 0 }

    val areGiven get() = given.isNotEmpty()

    /** The voltage; null when there is none, more than 1, or a doubt about it. */
    val only: Voltage? =
        given
            .takeIf { all -> all.distinctBy { it.value }.size == 1 && all.none { it.isInDoubt } }
            ?.let { kilovolts(it.first().value) }

    /** The name without them, and without the numbers right before them. */
    val rest = said.replace(WITH_ALL_BEFORE, " ")

    private companion object {
        val WITH_UNIT = Regex("""($NUMBER)\s*kv(?!\p{L})""")
        val WITH_ALL_BEFORE = Regex("""[^\p{L}]*\d\s*kv(?!\p{L})""")
    }
}

/** A number in the name [said], at the place [digits]. With its unit, it takes the place [whole]. */
private class NamedNumber(
    said: String,
    digits: IntRange,
    whole: IntRange = digits,
) {
    val value = said.substring(digits).toDouble()

    /**
     * Whether a number beside it may be a voltage too, as in "132-33 kV", or a
     * part of this one, as in "1,200 kV". Between them are only signs, or
     * "and", "or" or "to". A wrong voltage may give a setback that is too
     * small, and nobody is told. One that is not known is shown to the user to
     * check (A68, Q105).
     */
    val isInDoubt: Boolean =
        listOfNotNull(
            BEFORE.find(said.substring(0, whole.first))?.let { it.groupValues[1] to it.groupValues[2] },
            AFTER.find(said.substring(whole.last + 1))?.let { it.groupValues[2] to it.groupValues[1] },
        ).any { (other, between) ->
            "/" in between || between == "," || mayBeVoltage(other) || (other == "1" && value == REST_OF_1200)
        }

    /** A number that counts something is small and has no decimals. */
    private fun mayBeVoltage(other: String) = other.toDouble() >= SMALLEST_VOLTAGE_KV || "." in other

    private companion object {
        const val BETWEEN = """(?:[^\p{L}\d]|and|or|to)*"""
        val BEFORE = Regex("""($NUMBER)($BETWEEN)$""")
        val AFTER = Regex("""^($BETWEEN)($NUMBER)""")

        /** "1 200 kV" is the highest voltage in the table, written with a space. No other one has 4 digits. */
        const val REST_OF_1200 = 200.0
    }
}

private fun kilovolts(value: Double) = Voltage(value * VOLTS_PER_KV)

private const val NUMBER = """\d+(?:\.\d+)?"""

/** The lowest voltage that a number without a unit is taken to say, in kV. Below it, it is the line's own. */
private const val SMALLEST_VOLTAGE_KV = 11.0

private const val VOLTS_PER_KV = 1_000.0
