package com.rensaar.solarlayout.site.domain

/** What happens to a plot or an obstacle when a draft is confirmed. */
enum class ChangeKind { ADDED, REMOVED, CORRECTED, UNCHANGED }

/**
 * 1 plot or obstacle of the current revision, of the draft or of both. [id]
 * is absent for an added one, and [place], the draft shape's, for a removed one.
 */
data class Change(
    val kind: ChangeKind,
    val mark: Mark,
    val name: String?,
    val id: LandId? = null,
    val place: Int? = null,
)
