package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.BeforeAndAfter
import com.rensaar.solarlayout.site.domain.DraftChange
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.UserAction
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.IdClass
import jakarta.persistence.Table
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.annotations.TenantId
import org.hibernate.type.SqlTypes
import java.io.Serializable
import java.util.UUID

/** The key of a draft change: its import and its number, from 1 for the first. */
data class DraftChangeKey(
    var importId: UUID? = null,
    var number: Int? = null,
) : Serializable {
    companion object {
        private const val serialVersionUID = 1L
    }
}

/** 1 change that the user made in a draft, with only what it touched (A59). */
@Entity
@Table(name = "site_draft_change")
@IdClass(DraftChangeKey::class)
class DraftChangeEntity(
    @Id @Column(name = "import_id") var importId: UUID,
    @Id var number: Int,
    @TenantId @Column(name = "tenant_id") var tenantId: UUID,
) {
    @Enumerated(EnumType.STRING)
    lateinit var action: UserAction

    var undone: Boolean = false

    @JdbcTypeCode(SqlTypes.JSON)
    var shapes: List<ShapeChangeJson> = emptyList()

    @JdbcTypeCode(SqlTypes.JSON)
    var added: List<AddedShapeJson> = emptyList()

    @JdbcTypeCode(SqlTypes.JSON_ARRAY)
    @Column(name = "outlines_before")
    var outlinesBefore: List<SuggestedOutlineJson>? = null

    @JdbcTypeCode(SqlTypes.JSON_ARRAY)
    @Column(name = "outlines_after")
    var outlinesAfter: List<SuggestedOutlineJson>? = null

    @Column(name = "checked_before")
    var checkedBefore: Boolean? = null

    @Column(name = "checked_after")
    var checkedAfter: Boolean? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "answered_before")
    var answeredBefore: List<QuestionJson>? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "answered_after")
    var answeredAfter: List<QuestionJson>? = null

    /** The plot setback in metres before and after, where each may be absent. Null when it was not touched. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "plot_setback")
    var plotSetback: List<Double?>? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "shared_land_before")
    var sharedLandBefore: List<SharedLandAnswerJson>? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "shared_land_after")
    var sharedLandAfter: List<SharedLandAnswerJson>? = null

    /** A number is used again when a new change takes the place of an undone one. */
    fun set(change: DraftChange) {
        action = change.action
        undone = change.isUndone
        shapes = change.shapes.map(ShapeChangeJson::of)
        added = change.added.map(AddedShapeJson::of)
        outlinesBefore = change.suggestedOutlines?.before?.map(SuggestedOutlineJson::of)
        outlinesAfter = change.suggestedOutlines?.after?.map(SuggestedOutlineJson::of)
        checkedBefore = change.obstaclesChecked?.before
        checkedAfter = change.obstaclesChecked?.after
        answeredBefore = change.answered?.before?.map(QuestionJson::of)
        answeredAfter = change.answered?.after?.map(QuestionJson::of)
        plotSetback = change.plotSetback?.let { listOf(it.before?.metres, it.after?.metres) }
        sharedLandBefore = change.sharedLandAnswers?.before?.map(SharedLandAnswerJson::of)
        sharedLandAfter = change.sharedLandAnswers?.after?.map(SharedLandAnswerJson::of)
    }

    fun toDomain() =
        DraftChange(
            action = action,
            shapes = shapes.map { it.toDomain() },
            added = added.map { it.toDomain() },
            suggestedOutlines = both(outlinesBefore, outlinesAfter) { all -> all.map { it.toDomain() } },
            obstaclesChecked = both(checkedBefore, checkedAfter) { it },
            answered = both(answeredBefore, answeredAfter) { all -> all.map { it.toDomain() }.toSet() },
            isUndone = undone,
            plotSetback = plotSetback?.let { (from, to) -> BeforeAndAfter(from?.let(::Length), to?.let(::Length)) },
            sharedLandAnswers = both(sharedLandBefore, sharedLandAfter) { all -> all.map { it.toDomain() } },
        )

    companion object {
        fun of(
            import: SiteImport,
            number: Int,
            change: DraftChange,
        ) = DraftChangeEntity(import.id.uuid, number, import.tenantId.uuid).apply { set(change) }
    }
}

private fun <T : Any, D> both(
    before: T?,
    after: T?,
    toDomain: (T) -> D,
): BeforeAndAfter<D>? = if (before == null || after == null) null else BeforeAndAfter(toDomain(before), toDomain(after))
