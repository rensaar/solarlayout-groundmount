package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage

/** The default setbacks of transmission lines, from the [rows] of the table that are for them. */
class LineSetbacks(
    rows: List<DefaultSetback>,
) {
    /** The rows of each kind of line, the lowest voltage first. */
    private val byCurrent: Map<LineCurrent, List<DefaultSetback>>

    init {
        require(
            rows.all { it.lineVoltage != null && it.lineCurrent != null },
        ) { "A line's row has a voltage and a current" }
        byCurrent =
            LineCurrent.entries.associateWith { current ->
                rows.filter { it.lineCurrent == current }.sortedBy { checkNotNull(it.lineVoltage) }
            }
        for ((current, own) in byCurrent) {
            require(own.isNotEmpty()) { "No default setback for a line of $current" }
            require(own.count { it.assumedWhenNotKnown } <= 1) { "More than 1 assumed voltage for $current" }
        }
    }

    /** The standard voltages of lines of this [current], the lowest first (Q107). */
    fun standardVoltages(current: LineCurrent): List<Voltage> =
        byCurrent.getValue(current).map { checkNotNull(it.lineVoltage) }

    /** The voltage that a line of this [current] is taken to have while its own is not known (Q105). */
    fun assumedVoltage(current: LineCurrent): Voltage? =
        byCurrent.getValue(current).firstOrNull { it.assumedWhenNotKnown }?.lineVoltage

    /** The voltage that is assumed for this [type]; null when its own is known, and for any other obstacle. */
    fun assumedVoltage(type: ObstacleType): Voltage? =
        type.lineCurrent?.takeIf { type.lineVoltage == null }?.let(::assumedVoltage)

    /**
     * The default distance to keep from a line of this [voltage]. When it is
     * not known and none is assumed, that is the largest of its kind (A128).
     * Above the table, it is the largest for AC (A22).
     */
    internal fun defaultFor(
        current: LineCurrent,
        voltage: Voltage?,
    ): Length {
        val taken = voltage ?: assumedVoltage(current) ?: return largestFor(current)
        return rowFor(current, taken)?.distance ?: largestFor(LineCurrent.AC)
    }

    /** Why the user is asked to check the voltage of a line of this [type]. Null when there is nothing to check. */
    fun voltageToCheck(type: ObstacleType): VoltageToCheck? {
        val current = type.lineCurrent ?: return null
        val voltage = type.lineVoltage
        return when {
            voltage == null -> VoltageToCheck.NOT_KNOWN
            rowFor(current, voltage) == null -> VoltageToCheck.ABOVE_TABLE
            else -> null
        }
    }

    private fun largestFor(current: LineCurrent) = byCurrent.getValue(current).maxOf { it.distance }

    /** The row for this [voltage], or for the next higher one of the same kind (Q22, Q34). */
    private fun rowFor(
        current: LineCurrent,
        voltage: Voltage,
    ) = byCurrent.getValue(current).firstOrNull { checkNotNull(it.lineVoltage) >= voltage }
}
