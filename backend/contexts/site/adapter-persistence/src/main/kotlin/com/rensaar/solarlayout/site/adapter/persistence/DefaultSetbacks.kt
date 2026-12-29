package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.application.DefaultSetbacks
import com.rensaar.solarlayout.site.domain.DefaultSetback
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.ObstacleKind
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import org.hibernate.annotations.Immutable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository

/** A default setback. Global: the same for every tenant, and changed only by a migration. */
@Entity
@Immutable
@Table(name = "default_setback")
class DefaultSetbackEntity(
    @Id var id: Int,
    @Column(name = "applies_to") var appliesTo: String,
    @Enumerated(EnumType.STRING) @Column(name = "line_current") var lineCurrent: LineCurrent?,
    @Column(name = "line_voltage_v") var lineVoltageVolts: Double?,
    @Column(name = "distance_m") var distanceMetres: Double,
    @Column(name = "assumed_when_not_known") var assumedWhenNotKnown: Boolean,
) {
    fun toDomain() =
        DefaultSetback(
            appliesTo = if (appliesTo == PLOT_BOUNDARY) null else ObstacleKind.valueOf(appliesTo),
            distance = Length(distanceMetres),
            lineVoltage = lineVoltageVolts?.let(::Voltage),
            lineCurrent = lineCurrent,
            assumedWhenNotKnown = assumedWhenNotKnown,
        )

    private companion object {
        const val PLOT_BOUNDARY = "PLOT_BOUNDARY"
    }
}

interface DefaultSetbackRows : JpaRepository<DefaultSetbackEntity, Int>

/** The default setbacks in Postgres. */
@Repository
class JpaDefaultSetbacks(
    private val rows: DefaultSetbackRows,
) : DefaultSetbacks {
    override fun all(): List<DefaultSetback> = rows.findAll().map { it.toDomain() }
}
