package com.rensaar.solarlayout.site.domain

import java.time.Instant

/** What the user did in a draft, as 1 change that Undo reverses (Q78, A59). */
enum class UserAction(
    /** Whether it says that the obstacles are complete, for the plots as it leaves them (A61). */
    internal val checksObstacles: Boolean = false,
) {
    ACCEPT_OUTLINES,
    ACCEPT_OBSTACLES(checksObstacles = true),
    MARK,
    DESCRIBE,
    JOIN_POINTS,
    RESOLVE,
    UNDO_REPAIR,
    CONFIRM_MATCH,
    MARK_AS_NEW,
    CHECK_OBSTACLES(checksObstacles = true),
    ADD_OBSTACLE,
    REDRAW_OBSTACLE,
    REMOVE_OBSTACLE,
    BRING_BACK_OBSTACLE,
    GIVE_PLOT_SETBACK,
    JOIN_PLOTS,
    KEEP_SHARED_LAND,
}

internal fun SiteImport.refuseClosed() {
    if (!isDraft) throw ImportClosed(id)
}

/**
 * A draft that started from the current revision changes no plot, except to
 * solve an overlap (A142), and an obstacle only by hand (Q36, Q87).
 */
internal fun SiteImport.refuseFixedShapes() = refuseUnless(source.editedFrom == null, Refusal.SHAPES_ARE_FIXED)

/** The import closed, without the changes, which are no longer needed. */
internal fun SiteImport.closed(
    state: ImportState,
    at: Instant,
): SiteImport {
    refuseClosed()
    return copy(state = state, changes = emptyList(), updatedAt = at)
}

/**
 * The draft after the user's [action], which is kept as 1 change to undo
 * (A59). A question that it closed was answered (A62), and the obstacles are
 * to be checked again when it changed the land of a plot (A61).
 */
internal fun SiteImport.change(
    at: Instant,
    action: UserAction,
    act: SiteImport.() -> SiteImport,
): SiteImport {
    refuseClosed()
    val acted = act()
    val open = acted.openQuestions
    val changed =
        acted.copy(
            answered = answered + openQuestions - open,
            obstaclesChecked = action.checksObstacles || (obstaclesChecked && acted.landOfPlots == landOfPlots),
        )
    return changed.copy(changes = changes.with(DraftChange.between(this, changed, action)), updatedAt = at)
}

/** The land of each plot as it is drawn now, by its place, and who keeps what they share. */
private val SiteImport.landOfPlots
    get() = shapes.filter { it.mark == Mark.PLOT }.associate { it.place to it.shape } to sharedLandAnswers

/** As [change], for what may not change in a draft that started from the current revision. */
internal fun SiteImport.changeShapes(
    at: Instant,
    action: UserAction,
    act: SiteImport.() -> List<DraftShape>,
): SiteImport =
    change(at, action) {
        refuseFixedShapes()
        copy(shapes = act())
    }

/**
 * The draft with another boundary for the shape at [place], matched again.
 * When the file draws it as an area, the outlines are found again (A55), and
 * [take] says what else the import takes among them.
 */
internal fun SiteImport.withBoundary(
    place: Int,
    current: SiteRevision?,
    suggestions: SiteSuggestions,
    checked: (DraftShape) -> DraftShape,
    take: SiteImport.(List<FoundOutline>) -> SiteImport = { this },
): SiteImport {
    refuseFixedShapes()
    val shape = shapeAt(place)
    val fixed = copy(shapes = shapes.with(checked(shape)))
    if (!shape.isDrawnAsArea) return fixed.matched(current, setOf(place))
    val found = suggestions.outlinesIn(fixed.ownShapes)
    return fixed
        .copy(suggestedOutlines = found.map { it.outline })
        .matched(current, setOf(place), found)
        .take(found)
}
