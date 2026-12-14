package com.rensaar.solarlayout.equipmentcatalog.adapter.pvsyst

import com.rensaar.solarlayout.equipmentcatalog.application.UnreadableSpecFile
import com.rensaar.solarlayout.equipmentcatalog.domain.Transformer
import io.kotest.assertions.assertSoftly
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.MethodSource
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.io.File

/**
 * The recorded sample files in fixtures/public, 1 for each way the PAN and
 * OND formats vary, read against the values in fixtures/public/expected.json
 * (fixtures/README.md).
 */
class PvsystSpecReaderTest {
    private val reader = PvsystSpecReader()

    @ParameterizedTest(name = "{0}")
    @MethodSource("pvModules")
    fun `a PAN file gives the module's values in SI units`(sample: Sample) {
        val spec = reader.pvModule(sample.bytes)
        val e = sample.expected

        assertSoftly {
            spec.name.manufacturer shouldBe e.text("manufacturer_in_file")
            spec.name.model shouldBe e.text("model")
            spec.cells.technology shouldBe e.text("technology")
            spec.cells.inSeries shouldBe e.int("cells_series")
            spec.cells.inParallel shouldBe e.int("cells_parallel")
            spec.cells.bifaciality shouldBe e.numberOrNull("bifaciality")
            spec.ratings.nominalPower.watts shouldBe e.number("pnom_w")
            spec.ratings.shortCircuitCurrent.amperes shouldBe e.number("isc_a")
            spec.ratings.openCircuitVoltage.volts shouldBe e.number("voc_v")
            spec.ratings.maxPowerCurrent.amperes shouldBe e.number("imp_a")
            spec.ratings.maxPowerVoltage.volts shouldBe e.number("vmp_v")
            // mA/°C, mV/°C and %/°C in the file; A/K, V/K and a fraction per K in the spec.
            spec.coefficients.shortCircuitCurrent.amperesPerKelvin shouldBe
                (e.number("mu_isc_ma_per_c") / 1_000 near 1e-12)
            spec.coefficients.openCircuitVoltage?.voltsPerKelvin shouldBe e.numberOrNull("mu_voc_mv_per_c")?.div(1_000)
            spec.coefficients.maxPower.perKelvin shouldBe (e.number("mu_pmp_pct_per_c") / 100 near 1e-12)
            spec.maxSystemVoltage?.volts shouldBe e.numberOrNull("vmax_iec_v")
            spec.size.width.metres shouldBe e.number("width_m")
            spec.size.length.metres shouldBe e.number("height_m")
            spec.size.weight?.kilograms shouldBe e.numberOrNull("weight_kg")
            spec.efficiency * 100 shouldBe (e.number("efficiency_pct") near 0.01)
        }
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("inverters")
    fun `an OND file gives the inverter's values in SI units`(sample: Sample) {
        val spec = reader.inverter(sample.bytes)
        val e = sample.expected

        assertSoftly {
            spec.name.manufacturer shouldBe e.text("manufacturer_in_file")
            spec.name.model shouldBe e.text("model")
            // kW in the file, W in the spec.
            spec.ac.nominalPower.watts shouldBe (e.number("pnom_ac_kw") * 1_000 near 1e-6)
            spec.ac.maxPower.watts shouldBe (e.number("pmax_ac_kw") * 1_000 near 1e-6)
            spec.ac.nominalVoltage.volts shouldBe e.number("v_out_ac")
            spec.ac.phases shouldBe e.int("phases")
            spec.dc.minMppVoltage.volts shouldBe e.number("vmpp_min_v")
            spec.dc.maxMppVoltage.volts shouldBe e.number("vmpp_max_v")
            spec.dc.maxVoltage.volts shouldBe e.number("v_abs_max_v")
            spec.dc.mpptCount shouldBe e.int("nb_mppt")
            spec.efficiency.max shouldBe (e.number("effic_max_pct") / 100 near 1e-12)
            spec.efficiency.euro shouldBe e.numberOrNull("effic_euro_pct")?.div(100)
            spec.transformer shouldBe TRANSFORMERS.getValue(e.text("transformer"))
        }
    }

    @Test
    fun `the central inverter gives its 5 inputs on 3 MPPTs`() {
        val spec = reader.inverter(sample("ond", "Sungrow_SG3300UD-20_20230419_V1.OND"))

        spec.dc.mpptCount shouldBe 3
        spec.dc.inputCount shouldBe 5
    }

    @Test
    fun `an inverter file is refused as a module, and a module file as an inverter`() {
        shouldThrow<UnreadableSpecFile.WrongKind> { reader.pvModule(sample("ond", "Fronius_Galvo-3.1-1.OND")) }
        shouldThrow<UnreadableSpecFile.WrongKind> { reader.inverter(sample("pan", "Silfab_SIL-630-XL.PAN")) }
        shouldThrow<UnreadableSpecFile.WrongKind> { reader.pvModule("not a PVsyst file".toByteArray()) }
    }

    @Test
    fun `a module file without required values names each missing key`() {
        val text = sample("pan", "Silfab_SIL-630-XL.PAN").toString(Charsets.UTF_8)
        val cut = text.lines().filterNot { it.trim().startsWith("PNom=") || it.trim().startsWith("Voc=") }

        val error = shouldThrow<UnreadableSpecFile.Incomplete> { reader.pvModule(cut.joinToString("\n").toByteArray()) }

        error.missing shouldContainExactlyInAnyOrder listOf("PNom", "Voc")
    }

    @Test
    fun `a module file whose values break a spec rule names the field`() {
        val text = sample("pan", "Silfab_SIL-630-XL.PAN").toString(Charsets.UTF_8)
        // A maximum power current above the short-circuit current.
        val broken = text.lines().map { if (it.trim().startsWith("Imp=")) "Imp=99.0" else it }

        val error = shouldThrow<UnreadableSpecFile.Invalid> { reader.pvModule(broken.joinToString("\n").toByteArray()) }

        error.fields shouldBe listOf("ratings.maxPowerCurrent")
    }

    /** A sample file and its expected values, named by its file and the variation it covers. */
    class Sample(
        val bytes: ByteArray,
        val expected: JsonNode,
    ) {
        override fun toString() = "${expected.text("file")}: ${expected.text("variation")}"
    }

    companion object {
        private val fixtures = File(System.getProperty("fixtures.dir"))
        private val expected: JsonNode = JsonMapper.builder().build().readTree(fixtures.resolve("expected.json"))
        private val TRANSFORMERS = mapOf("Without" to Transformer.NONE, "HFTransfo" to Transformer.HIGH_FREQUENCY)

        @JvmStatic
        fun pvModules() = samples("pan")

        @JvmStatic
        fun inverters() = samples("ond")

        // JsonNode.map is Jackson's own, so the nodes become a Kotlin list first.
        private fun samples(kind: String): List<Sample> =
            expected.get(kind).toList().map { Sample(sample(kind, it.text("file")), it) }

        private fun sample(
            kind: String,
            name: String,
        ) = fixtures.resolve(kind).resolve(name).readBytes()

        private fun JsonNode.text(field: String): String = get(field).asString()

        private fun JsonNode.number(field: String): Double = get(field).asDouble()

        private fun JsonNode.int(field: String): Int = get(field).asInt()

        private fun JsonNode.numberOrNull(field: String): Double? = get(field)?.takeUnless { it.isNull }?.asDouble()

        private infix fun Double.near(tolerance: Double) = this plusOrMinus tolerance
    }
}
