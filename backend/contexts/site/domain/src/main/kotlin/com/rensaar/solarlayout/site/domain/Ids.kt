package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.TypedId
import com.rensaar.solarlayout.sharedkernel.TypedIdKind
import java.util.UUID

/** The land available to 1 project (ADR 040). */
@JvmInline
value class SiteId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<SiteId>("site", ::SiteId)
}

/** A change to a site being prepared. */
@JvmInline
value class SiteImportId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<SiteImportId>("simp", ::SiteImportId)
}

/** The project a site belongs to. Site knows another context's project only by its ID. */
@JvmInline
value class ProjectId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<ProjectId>("prj", ::ProjectId)
}

/** What a draft shape can be matched with: a plot or an obstacle of the current revision. */
sealed interface LandId : TypedId

/** A piece of land, not its exact shape: a corrected plot keeps its ID from 1 revision to the next (ADR 039). */
@JvmInline
value class PlotId(
    override val uuid: UUID,
) : LandId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<PlotId>("plot", ::PlotId)
}

/** An obstacle, which keeps its ID as a plot does. */
@JvmInline
value class ObstacleId(
    override val uuid: UUID,
) : LandId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<ObstacleId>("obs", ::ObstacleId)
}
