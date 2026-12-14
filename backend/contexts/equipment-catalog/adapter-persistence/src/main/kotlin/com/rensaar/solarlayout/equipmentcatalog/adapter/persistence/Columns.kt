package com.rensaar.solarlayout.equipmentcatalog.adapter.persistence

import com.rensaar.solarlayout.equipmentcatalog.domain.AcRatings
import com.rensaar.solarlayout.equipmentcatalog.domain.Cells
import com.rensaar.solarlayout.equipmentcatalog.domain.CurrentPerKelvin
import com.rensaar.solarlayout.equipmentcatalog.domain.DcInput
import com.rensaar.solarlayout.equipmentcatalog.domain.Efficiency
import com.rensaar.solarlayout.equipmentcatalog.domain.EquipmentName
import com.rensaar.solarlayout.equipmentcatalog.domain.FractionPerKelvin
import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.ModuleSize
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.SourceFile
import com.rensaar.solarlayout.equipmentcatalog.domain.SpecRevision
import com.rensaar.solarlayout.equipmentcatalog.domain.StcRatings
import com.rensaar.solarlayout.equipmentcatalog.domain.TemperatureCoefficients
import com.rensaar.solarlayout.equipmentcatalog.domain.Transformer
import com.rensaar.solarlayout.equipmentcatalog.domain.VoltagePerKelvin
import com.rensaar.solarlayout.persistence.Stamp
import com.rensaar.solarlayout.sharedkernel.Current
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Mass
import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.Voltage
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.MappedSuperclass
import jakarta.persistence.Version
import java.io.Serializable
import java.time.Instant
import java.util.UUID

// The column mappings that the global and tenant tables share (ADR 032):
// only the table names and the tenant column differ.

/**
 * The columns of an item row, and what both kinds of item row give the
 * repository: its owner, its copy source and its revisions, oldest first.
 */
@MappedSuperclass
abstract class ItemRow<S>(
    @Id var id: UUID,
    @Column(name = "archived_at") var archivedAt: Instant?,
    // Null until the first insert, so Spring Data persists a new item
    // instead of merging it; Hibernate then starts it at 0.
    @Version var version: Long?,
    @Embedded var stamp: Stamp,
) {
    abstract val owner: Owner

    open val copiedFromId: UUID? get() = null

    abstract val revisionRows: List<RevisionRow<S>>

    /** Adds [revision], made [by] a user, as a row of its own. */
    abstract fun addRevision(
        revision: SpecRevision<S>,
        by: UserId,
    )
}

/** The key of a revision row: its item and its number. */
data class RevisionKey(
    var itemId: UUID? = null,
    var number: Int? = null,
) : Serializable {
    companion object {
        private const val serialVersionUID = 1L
    }
}

/** The columns of a revision row, except its spec. A revision row never changes. */
@MappedSuperclass
abstract class RevisionRow<S>(
    @Id @Column(name = "item_id") var itemId: UUID,
    @Id var number: Int,
) {
    @Embedded lateinit var file: FileColumns

    @Column(name = "created_at")
    lateinit var createdAt: Instant

    @Column(name = "created_by")
    lateinit var createdBy: UUID

    abstract fun spec(): S

    /** Sets the file and creation columns of [revision], made [by] a user. */
    fun stamp(
        revision: SpecRevision<S>,
        by: UserId,
    ) {
        file = FileColumns.of(revision.source)
        createdAt = revision.createdAt
        createdBy = by.uuid
    }

    fun toDomain() = SpecRevision(number, spec(), file.toDomain(), createdAt)
}

/** The owner of a row of 1 tenant. */
internal fun tenantOwner(tenantId: UUID): Owner = Owner.Tenant(TenantId(tenantId))

/** The original file of a revision. */
@Embeddable
class FileColumns(
    @Column(name = "file_key") var key: String,
    @Column(name = "file_name") var name: String,
    @Column(name = "file_size_bytes") var sizeBytes: Long,
    @Column(name = "file_sha256") var sha256: String,
) {
    fun toDomain() = SourceFile(key, name, sizeBytes, sha256)

    companion object {
        fun of(file: SourceFile) = FileColumns(file.key, file.name, file.sizeBytes, file.sha256)
    }
}

/** A maker and model. */
@Embeddable
class NameColumns(
    var manufacturer: String,
    var model: String,
) {
    fun toDomain() = EquipmentName(manufacturer, model)

    companion object {
        fun of(name: EquipmentName) = NameColumns(name.manufacturer, name.model)
    }
}

/** A PV module's cells. */
@Embeddable
class CellColumns(
    var technology: String,
    @Column(name = "cells_in_series") var inSeries: Int,
    @Column(name = "cells_in_parallel") var inParallel: Int,
    var bifaciality: Double?,
) {
    fun toDomain() = Cells(technology, inSeries, inParallel, bifaciality)

    companion object {
        fun of(cells: Cells) = CellColumns(cells.technology, cells.inSeries, cells.inParallel, cells.bifaciality)
    }
}

/** A PV module's ratings at standard test conditions. */
@Embeddable
class RatingColumns(
    @Column(name = "nominal_power_w") var nominalPowerWatts: Double,
    @Column(name = "short_circuit_current_a") var shortCircuitCurrentAmperes: Double,
    @Column(name = "open_circuit_voltage_v") var openCircuitVoltageVolts: Double,
    @Column(name = "max_power_current_a") var maxPowerCurrentAmperes: Double,
    @Column(name = "max_power_voltage_v") var maxPowerVoltageVolts: Double,
) {
    fun toDomain() =
        StcRatings(
            Power(nominalPowerWatts),
            Current(shortCircuitCurrentAmperes),
            Voltage(openCircuitVoltageVolts),
            Current(maxPowerCurrentAmperes),
            Voltage(maxPowerVoltageVolts),
        )

    companion object {
        fun of(ratings: StcRatings) =
            with(ratings) {
                RatingColumns(
                    nominalPower.watts,
                    shortCircuitCurrent.amperes,
                    openCircuitVoltage.volts,
                    maxPowerCurrent.amperes,
                    maxPowerVoltage.volts,
                )
            }
    }
}

/** A PV module's temperature coefficients. */
@Embeddable
class CoefficientColumns(
    @Column(name = "isc_coefficient_a_per_k") var shortCircuitCurrent: Double,
    @Column(name = "voc_coefficient_v_per_k") var openCircuitVoltage: Double?,
    @Column(name = "pmax_coefficient_per_k") var maxPower: Double,
) {
    fun toDomain() =
        TemperatureCoefficients(
            CurrentPerKelvin(shortCircuitCurrent),
            openCircuitVoltage?.let(::VoltagePerKelvin),
            FractionPerKelvin(maxPower),
        )

    companion object {
        fun of(coefficients: TemperatureCoefficients) =
            with(coefficients) {
                CoefficientColumns(
                    shortCircuitCurrent.amperesPerKelvin,
                    openCircuitVoltage?.voltsPerKelvin,
                    maxPower.perKelvin,
                )
            }
    }
}

/** A PV module's size and weight. */
@Embeddable
class SizeColumns(
    @Column(name = "width_m") var widthMetres: Double,
    @Column(name = "length_m") var lengthMetres: Double,
    @Column(name = "weight_kg") var weightKilograms: Double?,
) {
    fun toDomain() = ModuleSize(Length(widthMetres), Length(lengthMetres), weightKilograms?.let(::Mass))

    companion object {
        fun of(size: ModuleSize) = SizeColumns(size.width.metres, size.length.metres, size.weight?.kilograms)
    }
}

/** A PV module's spec, in SI units. */
@Embeddable
class PvModuleSpecColumns(
    @Embedded var name: NameColumns,
    @Embedded var cells: CellColumns,
    @Embedded var ratings: RatingColumns,
    @Embedded var coefficients: CoefficientColumns,
    @Embedded var size: SizeColumns,
    @Column(name = "max_system_voltage_v") var maxSystemVoltageVolts: Double?,
) {
    fun toDomain() =
        PvModuleSpec(
            name.toDomain(),
            cells.toDomain(),
            ratings.toDomain(),
            coefficients.toDomain(),
            size.toDomain(),
            maxSystemVoltageVolts?.let(::Voltage),
        )

    companion object {
        fun of(spec: PvModuleSpec) =
            PvModuleSpecColumns(
                NameColumns.of(spec.name),
                CellColumns.of(spec.cells),
                RatingColumns.of(spec.ratings),
                CoefficientColumns.of(spec.coefficients),
                SizeColumns.of(spec.size),
                spec.maxSystemVoltage?.volts,
            )
    }
}

/** An inverter's AC side. */
@Embeddable
class AcColumns(
    @Column(name = "nominal_ac_power_w") var nominalPowerWatts: Double,
    @Column(name = "max_ac_power_w") var maxPowerWatts: Double,
    @Column(name = "nominal_ac_voltage_v") var nominalVoltageVolts: Double,
    var phases: Int,
) {
    fun toDomain() = AcRatings(Power(nominalPowerWatts), Power(maxPowerWatts), Voltage(nominalVoltageVolts), phases)

    companion object {
        fun of(ac: AcRatings) = AcColumns(ac.nominalPower.watts, ac.maxPower.watts, ac.nominalVoltage.volts, ac.phases)
    }
}

/** An inverter's DC side. */
@Embeddable
class DcColumns(
    @Column(name = "min_mpp_voltage_v") var minMppVoltageVolts: Double,
    @Column(name = "max_mpp_voltage_v") var maxMppVoltageVolts: Double,
    @Column(name = "max_dc_voltage_v") var maxVoltageVolts: Double,
    @Column(name = "mppt_count") var mpptCount: Int,
    @Column(name = "input_count") var inputCount: Int?,
) {
    fun toDomain() =
        DcInput(
            Voltage(minMppVoltageVolts),
            Voltage(maxMppVoltageVolts),
            Voltage(maxVoltageVolts),
            mpptCount,
            inputCount,
        )

    companion object {
        fun of(dc: DcInput) =
            DcColumns(dc.minMppVoltage.volts, dc.maxMppVoltage.volts, dc.maxVoltage.volts, dc.mpptCount, dc.inputCount)
    }
}

/** An inverter's spec, in SI units. */
@Embeddable
class InverterSpecColumns(
    @Embedded var name: NameColumns,
    @Embedded var ac: AcColumns,
    @Embedded var dc: DcColumns,
    @Column(name = "max_efficiency") var maxEfficiency: Double,
    @Column(name = "euro_efficiency") var euroEfficiency: Double?,
    @Enumerated(EnumType.STRING) var transformer: Transformer,
) {
    fun toDomain() =
        InverterSpec(
            name.toDomain(),
            ac.toDomain(),
            dc.toDomain(),
            Efficiency(maxEfficiency, euroEfficiency),
            transformer,
        )

    companion object {
        fun of(spec: InverterSpec) =
            InverterSpecColumns(
                NameColumns.of(spec.name),
                AcColumns.of(spec.ac),
                DcColumns.of(spec.dc),
                spec.efficiency.max,
                spec.efficiency.euro,
                spec.transformer,
            )
    }
}
