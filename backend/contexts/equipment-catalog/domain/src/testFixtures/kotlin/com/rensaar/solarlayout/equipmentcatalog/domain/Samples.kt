package com.rensaar.solarlayout.equipmentcatalog.domain

import com.rensaar.solarlayout.sharedkernel.Current
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Mass
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.Voltage
import java.time.Instant
import java.util.UUID

// Test data builders for the equipment catalog (architecture, "Testing
// strategy"). The values are a real bifacial 650 W module and a real 350 kW
// string inverter; a test changes only what it is about.

fun pvModuleSpec(
    model: String = "156HC-650 M10 NTYP SL Bifacial",
    ratings: StcRatings = stcRatings(),
    bifaciality: Double? = 0.78,
): PvModuleSpec =
    PvModuleSpec(
        name = EquipmentName("Heliene Inc", model),
        cells = Cells("mtSiMono", inSeries = 78, inParallel = 2, bifaciality = bifaciality),
        ratings = ratings,
        coefficients =
            TemperatureCoefficients(CurrentPerKelvin(0.00733), VoltagePerKelvin(-0.138), FractionPerKelvin(-0.0031)),
        size = ModuleSize(Length(1.134), Length(2.464), Mass(31.0)),
        maxSystemVoltage = Voltage(1500.0),
    )

fun stcRatings(
    maxPowerCurrent: Double = 13.22,
    maxPowerVoltage: Double = 49.24,
) = StcRatings(Power(650.0), Current(13.9), Voltage(58.0), Current(maxPowerCurrent), Voltage(maxPowerVoltage))

fun inverterSpec(
    dc: DcInput = dcInput(),
    curve: List<EfficiencyPoint> = listOf(point(1_733.0, 0.0), point(35_000.0, 34_270.0), point(350_000.0, 346_010.0)),
): InverterSpec =
    InverterSpec(
        name = EquipmentName("Chint Power Systems (CPS)", "CPS SCH350KTL-DO/US-800"),
        ac = AcRatings(Power(350_000.0), Power(350_000.0), Voltage(800.0), phases = 3),
        dc = dc,
        efficiency = Efficiency(max = 0.9901, euro = 0.9849, curve = curve),
        transformer = Transformer.NONE,
    )

fun dcInput(
    minMppVoltage: Double = 500.0,
    maxMppVoltage: Double = 1500.0,
    maxVoltage: Double = 1500.0,
) = DcInput(Voltage(minMppVoltage), Voltage(maxMppVoltage), Voltage(maxVoltage), mpptCount = 15, inputCount = 30)

fun point(
    dcWatts: Double,
    acWatts: Double,
) = EfficiencyPoint(Power(dcWatts), Power(acWatts))

fun sourceFile(name: String = "module.PAN") =
    SourceFile(
        key = "tenants/ten_x/equipment/${UUID.randomUUID()}",
        name = name,
        sizeBytes = 2_190,
        sha256 = "a".repeat(64),
    )

val T0: Instant = Instant.parse("2026-12-14T10:00:00Z")

fun moduleId(): PvModuleId = PvModuleId(UUID.randomUUID())
