package com.rensaar.solarlayout.equipmentcatalog.adapter.pvsyst

import com.rensaar.solarlayout.equipmentcatalog.application.SpecFileReader
import com.rensaar.solarlayout.equipmentcatalog.application.UnreadableSpecFile
import com.rensaar.solarlayout.equipmentcatalog.domain.AcRatings
import com.rensaar.solarlayout.equipmentcatalog.domain.Cells
import com.rensaar.solarlayout.equipmentcatalog.domain.CurrentPerKelvin
import com.rensaar.solarlayout.equipmentcatalog.domain.DcInput
import com.rensaar.solarlayout.equipmentcatalog.domain.Efficiency
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentName
import com.rensaar.solarlayout.equipmentcatalog.domain.FractionPerKelvin
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.ModuleSize
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.StcRatings
import com.rensaar.solarlayout.equipmentcatalog.domain.TemperatureCoefficients
import com.rensaar.solarlayout.equipmentcatalog.domain.Transformer
import com.rensaar.solarlayout.equipmentcatalog.domain.VoltagePerKelvin
import com.rensaar.solarlayout.sharedkernel.Current
import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Mass
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.Voltage
import org.springframework.stereotype.Component

/**
 * Reads PVsyst's PAN and OND files into the catalog's specs, converting
 * PVsyst's units to SI: kW to W, mA/°C to A/K, mV/°C to V/K, % and %/°C to
 * fractions. PVsyst writes 0 for a value it does not know, so an optional
 * value of 0 is read as absent.
 */
@Component
class PvsystSpecReader : SpecFileReader {
    override fun pvModule(bytes: ByteArray): PvModuleSpec {
        val root =
            PvsystObject.read(bytes)?.takeIf { it.type == "pvModule" } ?: throw UnreadableSpecFile.WrongKind("PAN")
        val file = Keys(root)
        val commercial = Keys(root.child("PVObject_Commercial") ?: PvsystObject("pvCommercial"), file)
        val spec = {
            PvModuleSpec(
                name = EquipmentName(commercial.text("Manufacturer"), commercial.text("Model")),
                cells =
                    Cells(
                        technology = file.text("Technol"),
                        inSeries = file.count("NCelS"),
                        inParallel = file.count("NCelP"),
                        bifaciality = file.optional("BifacialityFactor"),
                    ),
                ratings =
                    StcRatings(
                        nominalPower = Power(file.number("PNom")),
                        shortCircuitCurrent = Current(file.number("Isc")),
                        openCircuitVoltage = Voltage(file.number("Voc")),
                        maxPowerCurrent = Current(file.number("Imp")),
                        maxPowerVoltage = Voltage(file.number("Vmp")),
                    ),
                coefficients =
                    TemperatureCoefficients(
                        shortCircuitCurrent = CurrentPerKelvin(file.number("muISC") / MILLI),
                        openCircuitVoltage = file.optional("muVocSpec")?.let { VoltagePerKelvin(it / MILLI) },
                        maxPower = FractionPerKelvin(file.number("muPmpReq") / PERCENT),
                    ),
                size =
                    ModuleSize(
                        width = Length(commercial.number("Width")),
                        length = Length(commercial.number("Height")),
                        weight = commercial.optional("Weight")?.let(::Mass),
                    ),
                maxSystemVoltage = file.optional("VMaxIEC")?.let(::Voltage),
            )
        }
        return build(file, spec)
    }

    override fun inverter(bytes: ByteArray): InverterSpec {
        val root =
            PvsystObject.read(bytes)?.takeIf { it.type == "pvGInverter" } ?: throw UnreadableSpecFile.WrongKind("OND")
        val file = Keys(root)
        val commercial = Keys(root.child("PVObject_Commercial") ?: PvsystObject("pvCommercial"), file)
        val converter = Keys(root.child("Converter") ?: PvsystObject("TConverter"), file)
        val spec = {
            InverterSpec(
                name = EquipmentName(commercial.text("Manufacturer"), commercial.text("Model")),
                ac =
                    AcRatings(
                        nominalPower = Power(converter.number("PNomConv") * KILO),
                        maxPower = Power(converter.number("PMaxOUT") * KILO),
                        nominalVoltage = Voltage(converter.number("VOutConv")),
                        phases = converter.choice("MonoTri", PHASES),
                    ),
                dc =
                    DcInput(
                        minMppVoltage = Voltage(converter.number("VMppMin")),
                        maxMppVoltage = Voltage(converter.number("VMPPMax")),
                        maxVoltage = Voltage(converter.number("VAbsMax")),
                        mpptCount = file.count("NbMPPT"),
                        inputCount = file.optional("NbInputs")?.toInt(),
                    ),
                efficiency =
                    Efficiency(
                        max = converter.number("EfficMax") / PERCENT,
                        euro = converter.optional("EfficEuro")?.let { it / PERCENT },
                    ),
                transformer = file.choice("Transfo", TRANSFORMERS, absent = Transformer.NONE),
            )
        }
        return build(file, spec)
    }

    /**
     * Builds the spec, then fails with what the file lacks or gets wrong.
     * A missing value comes first: its stand-in may break a spec rule too.
     */
    private fun <S> build(
        file: Keys,
        spec: () -> S,
    ): S {
        val built =
            try {
                spec()
            } catch (e: InvalidInput) {
                file.reject(e)
                null
            }
        file.throwIfUnreadable()
        return checkNotNull(built)
    }

    private companion object {
        const val KILO = 1_000.0
        const val MILLI = 1_000.0
        const val PERCENT = 100.0
        val PHASES = mapOf("Mono" to 1, "Tri" to 3)
        val TRANSFORMERS =
            mapOf(
                "Without" to Transformer.NONE,
                "HFTransfo" to Transformer.HIGH_FREQUENCY,
                "LFTransfo" to Transformer.LOW_FREQUENCY,
                "Transfo" to Transformer.LOW_FREQUENCY,
            )
    }
}

/**
 * The values of 1 PVsyst object, read as text, numbers or named choices. A
 * value that is missing, or not a number or a known choice, is noted and
 * replaced by a stand-in, so 1 read names every problem in the file. An
 * object nested in another shares its [missing] and [invalid] lists.
 */
private class Keys(
    private val source: PvsystObject,
    val missing: MutableList<String> = mutableListOf(),
    val invalid: MutableList<String> = mutableListOf(),
) {
    private var rejection: InvalidInput? = null

    constructor(source: PvsystObject, parent: Keys) : this(source, parent.missing, parent.invalid)

    fun value(key: String): String? = source.value(key)?.ifEmpty { null }

    fun text(key: String): String = value(key) ?: STAND_IN_TEXT.also { missing += key }

    fun number(key: String): Double = value(key)?.let { parse(key, it) } ?: STAND_IN_NUMBER.also { missing += key }

    fun count(key: String): Int = number(key).toInt()

    /** An optional number; absent when the key is missing or PVsyst wrote 0. */
    fun optional(key: String): Double? = value(key)?.let { parse(key, it) }?.takeIf { it != 0.0 }

    /** The choice [key] names; [absent] when the key is missing, if the value is optional. */
    fun <T> choice(
        key: String,
        choices: Map<String, T>,
        absent: T? = null,
    ): T {
        val value = value(key) ?: return absent ?: choices.values.first().also { missing += key }
        return choices[value] ?: choices.values.first().also { invalid += key }
    }

    /** The spec's fields that the values broke. */
    fun reject(error: InvalidInput) {
        rejection = error
        invalid += error.violations.map { it.field }
    }

    fun throwIfUnreadable() {
        if (missing.isNotEmpty()) throw UnreadableSpecFile.Incomplete(missing.distinct())
        if (invalid.isNotEmpty()) throw UnreadableSpecFile.Invalid(invalid.distinct(), rejection)
    }

    private fun parse(
        key: String,
        value: String,
    ): Double = value.toDoubleOrNull() ?: STAND_IN_NUMBER.also { invalid += key }

    private companion object {
        const val STAND_IN_TEXT = "missing"
        const val STAND_IN_NUMBER = 1.0
    }
}
