package com.rensaar.solarlayout.equipmentcatalog.adapter.web

import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.Transformer
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Current as ApiCurrent
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.CurrentPerKelvin as ApiCurrentPerKelvin
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.FractionPerKelvin as ApiFractionPerKelvin
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.InverterSpec as ApiInverterSpec
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Length as ApiLength
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Mass as ApiMass
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Power as ApiPower
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.PvModuleSpec as ApiPvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.Voltage as ApiVoltage
import com.rensaar.solarlayout.equipmentcatalog.adapter.web.api.VoltagePerKelvin as ApiVoltagePerKelvin

// The contract's shapes of the specs, in SI units with their unit names.

internal fun PvModuleSpec.toResponse() =
    ApiPvModuleSpec(
        manufacturer = name.manufacturer,
        model = name.model,
        technology = cells.technology,
        cellsInSeries = cells.inSeries,
        cellsInParallel = cells.inParallel,
        nominalPower = ApiPower(ratings.nominalPower.watts, ApiPower.Unit.W),
        shortCircuitCurrent = ApiCurrent(ratings.shortCircuitCurrent.amperes, ApiCurrent.Unit.A),
        openCircuitVoltage = ApiVoltage(ratings.openCircuitVoltage.volts, ApiVoltage.Unit.V),
        maxPowerCurrent = ApiCurrent(ratings.maxPowerCurrent.amperes, ApiCurrent.Unit.A),
        maxPowerVoltage = ApiVoltage(ratings.maxPowerVoltage.volts, ApiVoltage.Unit.V),
        shortCircuitCurrentCoefficient =
            ApiCurrentPerKelvin(coefficients.shortCircuitCurrent.amperesPerKelvin, ApiCurrentPerKelvin.Unit.A_SLASH_K),
        maxPowerCoefficient =
            ApiFractionPerKelvin(coefficients.maxPower.perKelvin, ApiFractionPerKelvin.Unit._1_SLASH_K),
        width = ApiLength(size.width.metres, ApiLength.Unit.M),
        length = ApiLength(size.length.metres, ApiLength.Unit.M),
        efficiency = efficiency,
        bifaciality = cells.bifaciality,
        openCircuitVoltageCoefficient =
            coefficients.openCircuitVoltage?.let {
                ApiVoltagePerKelvin(
                    it.voltsPerKelvin,
                    ApiVoltagePerKelvin.Unit.V_SLASH_K,
                )
            },
        maxSystemVoltage = maxSystemVoltage?.let { ApiVoltage(it.volts, ApiVoltage.Unit.V) },
        weight = size.weight?.let { ApiMass(it.kilograms, ApiMass.Unit.KG) },
    )

internal fun InverterSpec.toResponse() =
    ApiInverterSpec(
        manufacturer = name.manufacturer,
        model = name.model,
        nominalAcPower = ApiPower(ac.nominalPower.watts, ApiPower.Unit.W),
        maxAcPower = ApiPower(ac.maxPower.watts, ApiPower.Unit.W),
        nominalAcVoltage = ApiVoltage(ac.nominalVoltage.volts, ApiVoltage.Unit.V),
        phases = if (ac.phases == 1) ApiInverterSpec.Phases._1 else ApiInverterSpec.Phases._3,
        minMppVoltage = ApiVoltage(dc.minMppVoltage.volts, ApiVoltage.Unit.V),
        maxMppVoltage = ApiVoltage(dc.maxMppVoltage.volts, ApiVoltage.Unit.V),
        maxDcVoltage = ApiVoltage(dc.maxVoltage.volts, ApiVoltage.Unit.V),
        mpptCount = dc.mpptCount,
        maxEfficiency = efficiency.max,
        transformer = TRANSFORMERS.getValue(transformer),
        inputCount = dc.inputCount,
        euroEfficiency = efficiency.euro,
    )

private val TRANSFORMERS =
    mapOf(
        Transformer.NONE to ApiInverterSpec.Transformer.NONE,
        Transformer.HIGH_FREQUENCY to ApiInverterSpec.Transformer.HIGH_FREQUENCY,
        Transformer.LOW_FREQUENCY to ApiInverterSpec.Transformer.LOW_FREQUENCY,
    )
