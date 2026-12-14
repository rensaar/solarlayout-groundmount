package com.rensaar.solarlayout.equipmentcatalog.domain

import com.rensaar.solarlayout.sharedkernel.Current
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Mass
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import com.rensaar.solarlayout.sharedkernel.Voltage

// The values of 1 spec revision, in SI units (ADR 032). A spec checks its
// rules when it is built and reports every broken rule at once, so a file
// with several wrong values names them all.

/** Who makes a piece of equipment and what they call it. */
data class EquipmentName(
    val manufacturer: String,
    val model: String,
) {
    companion object {
        const val MAX = 120
    }
}

/** A change of current per kelvin of cell temperature, in A/K. */
@JvmInline
value class CurrentPerKelvin(
    val amperesPerKelvin: Double,
)

/** A change of voltage per kelvin of cell temperature, in V/K. */
@JvmInline
value class VoltagePerKelvin(
    val voltsPerKelvin: Double,
)

/** A relative change per kelvin of cell temperature, as a fraction: -0.0031 is -0.31 %/K. */
@JvmInline
value class FractionPerKelvin(
    val perKelvin: Double,
)

/** A module's cells: their technology, as PVsyst names it (such as `mtSiMono`), and their layout. */
data class Cells(
    val technology: String,
    val inSeries: Int,
    val inParallel: Int,
    /** Rear-side gain as a fraction of the front side; absent for a monofacial module. */
    val bifaciality: Double?,
)

/** A module's ratings at standard test conditions: 1,000 W/m² and 25 °C cells. */
data class StcRatings(
    val nominalPower: Power,
    val shortCircuitCurrent: Current,
    val openCircuitVoltage: Voltage,
    val maxPowerCurrent: Current,
    val maxPowerVoltage: Voltage,
)

/** How a module's ratings change with cell temperature. */
data class TemperatureCoefficients(
    val shortCircuitCurrent: CurrentPerKelvin,
    /** Absent when the file does not state it. */
    val openCircuitVoltage: VoltagePerKelvin?,
    val maxPower: FractionPerKelvin,
)

/** A module's outline and weight. */
data class ModuleSize(
    /** The short side. */
    val width: Length,
    /** The long side. */
    val length: Length,
    /** Absent when the file does not state it. */
    val weight: Mass?,
)

/** A PV module's spec: its ratings at standard test conditions, its temperature behaviour and its size. */
data class PvModuleSpec(
    val name: EquipmentName,
    val cells: Cells,
    val ratings: StcRatings,
    val coefficients: TemperatureCoefficients,
    val size: ModuleSize,
    /** The highest system voltage the module is rated for under IEC; absent when the file does not state it. */
    val maxSystemVoltage: Voltage?,
) {
    init {
        val v = Violations()
        v.name(name)
        v.text("cells.technology", cells.technology)
        v.positive("cells.inSeries", cells.inSeries.toDouble())
        v.positive("cells.inParallel", cells.inParallel.toDouble())
        cells.bifaciality?.let { v.fraction("cells.bifaciality", it) }
        with(ratings) {
            v.positive("ratings.nominalPower", nominalPower.watts)
            v.positive("ratings.shortCircuitCurrent", shortCircuitCurrent.amperes)
            v.positive("ratings.openCircuitVoltage", openCircuitVoltage.volts)
            v.positive("ratings.maxPowerCurrent", maxPowerCurrent.amperes)
            v.positive("ratings.maxPowerVoltage", maxPowerVoltage.volts)
            // The maximum power point lies inside the short-circuit and open-circuit limits.
            if (maxPowerCurrent > shortCircuitCurrent) v.add("ratings.maxPowerCurrent", ViolationCode.INVALID)
            if (maxPowerVoltage > openCircuitVoltage) v.add("ratings.maxPowerVoltage", ViolationCode.INVALID)
        }
        v.positive("size.width", size.width.metres)
        v.positive("size.length", size.length.metres)
        size.weight?.let { v.positive("size.weight", it.kilograms) }
        maxSystemVoltage?.let { v.positive("maxSystemVoltage", it.volts) }
        v.throwIfAny()
    }

    /** Nominal power over module area at 1,000 W/m², as a fraction. */
    val efficiency: Double
        get() = ratings.nominalPower.watts / (size.width.metres * size.length.metres * STC_IRRADIANCE)

    private companion object {
        const val STC_IRRADIANCE = 1_000.0
    }
}

/** How an inverter separates its DC and AC sides. */
enum class Transformer {
    NONE,
    HIGH_FREQUENCY,
    LOW_FREQUENCY,
}

/** An inverter's AC output. */
data class AcRatings(
    val nominalPower: Power,
    val maxPower: Power,
    val nominalVoltage: Voltage,
    /** 1 or 3. */
    val phases: Int,
)

/** An inverter's DC input: its maximum power point window and its inputs. */
data class DcInput(
    val minMppVoltage: Voltage,
    val maxMppVoltage: Voltage,
    /** The highest DC voltage the input withstands. */
    val maxVoltage: Voltage,
    val mpptCount: Int,
    /** Absent when the file does not state it. */
    val inputCount: Int?,
)

/** 1 point of an inverter's efficiency curve: the AC output at a DC input power. */
data class EfficiencyPoint(
    val dcPower: Power,
    val acPower: Power,
) {
    /** AC output over DC input, as a fraction. */
    val efficiency: Double get() = acPower.watts / dcPower.watts
}

/** An inverter's efficiency, as fractions. */
data class Efficiency(
    val max: Double,
    /** Absent when the file does not state it. */
    val euro: Double?,
    /** At nominal input voltage, by rising DC power. */
    val curve: List<EfficiencyPoint>,
)

/** A grid-tied inverter's spec: its AC ratings, its DC input window and its efficiency. */
data class InverterSpec(
    val name: EquipmentName,
    val ac: AcRatings,
    val dc: DcInput,
    val efficiency: Efficiency,
    val transformer: Transformer,
) {
    init {
        val v = Violations()
        v.name(name)
        v.positive("ac.nominalPower", ac.nominalPower.watts)
        if (ac.maxPower < ac.nominalPower) v.add("ac.maxPower", ViolationCode.INVALID)
        v.positive("ac.nominalVoltage", ac.nominalVoltage.volts)
        if (ac.phases !in PHASES) v.add("ac.phases", ViolationCode.INVALID)
        with(dc) {
            v.positive("dc.minMppVoltage", minMppVoltage.volts)
            // The MPP window sits inside the input's voltage limit.
            if (maxMppVoltage < minMppVoltage) v.add("dc.maxMppVoltage", ViolationCode.INVALID)
            if (maxVoltage < maxMppVoltage) v.add("dc.maxVoltage", ViolationCode.INVALID)
            v.positive("dc.mpptCount", mpptCount.toDouble())
            if (inputCount != null && inputCount < mpptCount) v.add("dc.inputCount", ViolationCode.INVALID)
        }
        v.fraction("efficiency.max", efficiency.max)
        efficiency.euro?.let { v.fraction("efficiency.euro", it) }
        val curve = efficiency.curve
        val rising = curve.zipWithNext().all { (a, b) -> b.dcPower > a.dcPower }
        if (!rising || !curve.all { it.isPossible() }) v.add("efficiency.curve", ViolationCode.INVALID)
        v.throwIfAny()
    }

    private companion object {
        /** Single-phase or 3-phase output. */
        val PHASES = setOf(1, 3)
    }
}

/** A DC input above 0, and an AC output from 0 up to that input. */
private fun EfficiencyPoint.isPossible() = dcPower.watts > 0.0 && acPower.watts >= 0.0 && acPower <= dcPower

private fun Violations.name(name: EquipmentName) {
    text("name.manufacturer", name.manufacturer)
    text("name.model", name.model)
}

private fun Violations.text(
    field: String,
    value: String,
) {
    when {
        value.isBlank() -> add(field, ViolationCode.BLANK)
        value.length > EquipmentName.MAX -> add(field, ViolationCode.TOO_LONG, EquipmentName.MAX.toLong())
    }
}

private fun Violations.positive(
    field: String,
    value: Double,
) {
    if (value <= 0.0) add(field, ViolationCode.NOT_POSITIVE)
}

private fun Violations.fraction(
    field: String,
    value: Double,
) {
    if (value <= 0.0 || value > 1.0) add(field, ViolationCode.INVALID)
}
