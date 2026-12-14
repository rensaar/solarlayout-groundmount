package com.rensaar.solarlayout.sharedkernel

import kotlin.time.Duration
import kotlin.time.DurationUnit

// Physical quantities in SI units (architecture, "Units and time"). Display
// units such as kWp, MWac and MWh exist only at the edges. Every value is a
// finite number: NaN and infinity are programming errors, not data.

/** Power in watts. */
@JvmInline
value class Power(
    val watts: Double,
) : Comparable<Power> {
    init {
        requireFinite(watts, "Power")
    }

    operator fun plus(other: Power) = Power(watts + other.watts)

    operator fun minus(other: Power) = Power(watts - other.watts)

    operator fun times(factor: Double) = Power(watts * factor)

    operator fun div(other: Power): Double = watts / other.watts

    /** The energy delivered at this power over [duration]. */
    operator fun times(duration: Duration) = Energy(watts * duration.toDouble(DurationUnit.HOURS))

    override fun compareTo(other: Power) = watts.compareTo(other.watts)

    override fun toString() = "$watts W"
}

/** Energy in watt-hours. */
@JvmInline
value class Energy(
    val wattHours: Double,
) : Comparable<Energy> {
    init {
        requireFinite(wattHours, "Energy")
    }

    operator fun plus(other: Energy) = Energy(wattHours + other.wattHours)

    operator fun minus(other: Energy) = Energy(wattHours - other.wattHours)

    operator fun times(factor: Double) = Energy(wattHours * factor)

    operator fun div(other: Energy): Double = wattHours / other.wattHours

    /** The constant power that delivers this energy over [duration]. */
    operator fun div(duration: Duration) = Power(wattHours / duration.toDouble(DurationUnit.HOURS))

    override fun compareTo(other: Energy) = wattHours.compareTo(other.wattHours)

    override fun toString() = "$wattHours Wh"
}

/** Length in metres. */
@JvmInline
value class Length(
    val metres: Double,
) : Comparable<Length> {
    init {
        requireFinite(metres, "Length")
    }

    operator fun plus(other: Length) = Length(metres + other.metres)

    operator fun minus(other: Length) = Length(metres - other.metres)

    operator fun times(factor: Double) = Length(metres * factor)

    operator fun div(other: Length): Double = metres / other.metres

    override fun compareTo(other: Length) = metres.compareTo(other.metres)

    override fun toString() = "$metres m"
}

/** Electric potential in volts. */
@JvmInline
value class Voltage(
    val volts: Double,
) : Comparable<Voltage> {
    init {
        requireFinite(volts, "Voltage")
    }

    override fun compareTo(other: Voltage) = volts.compareTo(other.volts)

    override fun toString() = "$volts V"
}

/** Electric current in amperes. */
@JvmInline
value class Current(
    val amperes: Double,
) : Comparable<Current> {
    init {
        requireFinite(amperes, "Current")
    }

    override fun compareTo(other: Current) = amperes.compareTo(other.amperes)

    override fun toString() = "$amperes A"
}

/** Mass in kilograms. */
@JvmInline
value class Mass(
    val kilograms: Double,
) : Comparable<Mass> {
    init {
        requireFinite(kilograms, "Mass")
    }

    override fun compareTo(other: Mass) = kilograms.compareTo(other.kilograms)

    override fun toString() = "$kilograms kg"
}

/** A plane angle in degrees, such as a tilt, an azimuth or a slope. */
@JvmInline
value class Angle(
    val degrees: Double,
) : Comparable<Angle> {
    init {
        requireFinite(degrees, "Angle")
    }

    val radians: Double get() = Math.toRadians(degrees)

    operator fun plus(other: Angle) = Angle(degrees + other.degrees)

    operator fun minus(other: Angle) = Angle(degrees - other.degrees)

    /** The same direction within 0° (inclusive) and 360° (exclusive), as an azimuth needs. */
    fun normalized(): Angle {
        val inTurn = degrees.mod(FULL_TURN)
        // A tiny negative angle rounds up to exactly 360, and -0.0 is not
        // 0.0 to every comparison: both become 0.
        return Angle(if (inTurn >= FULL_TURN || inTurn == 0.0) 0.0 else inTurn)
    }

    override fun compareTo(other: Angle) = degrees.compareTo(other.degrees)

    override fun toString() = "$degrees°"

    private companion object {
        const val FULL_TURN = 360.0
    }
}

private fun requireFinite(
    value: Double,
    quantity: String,
) = require(value.isFinite()) { "$quantity must be a finite number, not $value" }
