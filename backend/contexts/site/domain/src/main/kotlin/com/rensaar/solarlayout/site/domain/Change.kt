package com.rensaar.solarlayout.site.domain

/** What happens to a plot or an obstacle when a draft is confirmed. */
enum class ChangeKind { ADDED, REMOVED, CORRECTED, UNCHANGED }

/** What is different about a corrected plot or obstacle. */
enum class Correction { SHAPE, NAME, FACTS, SETBACK }

/**
 * 1 plot or obstacle of the current revision, of the draft or of both. [id]
 * is absent for an added one, and [place], the draft shape's, for a removed one.
 * [corrected] is empty unless it is corrected. A plot whose shape is corrected
 * has its area before and after (A108), the last only when it is known.
 */
data class Change(
    val kind: ChangeKind,
    val mark: Mark,
    val name: String?,
    val id: LandId? = null,
    val place: Int? = null,
    val corrected: Set<Correction> = emptySet(),
    val areaBefore: Area? = null,
    val areaAfter: Area? = null,
    /** Whether it is an obstacle added by hand that is not on the new land (Q88). Only a [ReviewedImport] knows. */
    val isDropped: Boolean = false,
)
