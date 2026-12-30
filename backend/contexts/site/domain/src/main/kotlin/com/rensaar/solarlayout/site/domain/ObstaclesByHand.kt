package com.rensaar.solarlayout.site.domain

import java.time.Instant

// What the user does to obstacles without a file (Q87). Each is 1 change of
// the draft, which keeps only the shape that it touched (Q78, A84).

/**
 * Adds an obstacle of this [kind], drawn as [shape], after the other shapes.
 * It gets a name from its type and the next free number, and each fact at its
 * start (A89). It may lie anywhere (A88).
 */
fun SiteImport.addObstacle(
    kind: ObstacleKind,
    shape: Shape,
    names: DefaultNames,
    at: Instant,
): SiteImport =
    change(at, UserAction.ADD_OBSTACLE) {
        refuseFromAFile()
        refuseUnusable(kind.problemOf(shape))
        val added =
            DraftShape(
                place = shapes.size + 1,
                name = shapes.freeNames(names).next(Mark.OBSTACLE, kind),
                folder = emptyList(),
                uploaded = shape,
                mark = Mark.OBSTACLE,
                origin = Origin.BY_HAND,
            )
        copy(shapes = shapes + added.withFacts(kind.startsAs(shape.form)))
    }

/**
 * Draws the obstacle at [place] again as [shape]. Only one added by hand can
 * be (A85). It stays the same obstacle, with its name and type.
 */
fun SiteImport.redrawObstacle(
    place: Int,
    shape: Shape,
    at: Instant,
): SiteImport =
    change(at, UserAction.REDRAW_OBSTACLE) {
        refuseFromAFile()
        val obstacle = shapeAt(place)
        refuseUnless(obstacle.mark == Mark.OBSTACLE, Refusal.NOT_AN_OBSTACLE)
        refuseUnless(obstacle.origin == Origin.BY_HAND, Refusal.SHAPE_FROM_A_FILE)
        refuseUnusable(obstacle.type?.kind?.problemOf(shape) ?: shape.problemAsDrawn())
        copy(shapes = shapes.with(obstacle.redrawnAs(shape)))
    }

/**
 * Removes the obstacle at [place]: any obstacle of a draft without a file, or
 * one added by hand. It stays among the shapes, left out, with its name and
 * facts, so that it can be brought back.
 */
fun SiteImport.removeObstacle(
    place: Int,
    at: Instant,
): SiteImport =
    change(at, UserAction.REMOVE_OBSTACLE) {
        val obstacle = shapeAt(place)
        refuseUnless(obstacle.mark == Mark.OBSTACLE, Refusal.NOT_AN_OBSTACLE)
        refuseUnless(canRemove(obstacle), Refusal.SHAPE_FROM_A_FILE)
        copy(shapes = shapes.with(obstacle.copy(mark = Mark.LEFT_OUT)))
    }

/** Brings back the removed obstacle at [place], whatever changed after its removal. */
fun SiteImport.bringBackObstacle(
    place: Int,
    at: Instant,
): SiteImport =
    change(at, UserAction.BRING_BACK_OBSTACLE) {
        val removed = shapeAt(place)
        refuseUnless(isRemoved(removed), Refusal.NOT_AN_OBSTACLE)
        copy(shapes = shapes.with(removed.copy(mark = Mark.OBSTACLE)))
    }

/** Whether the user removed this obstacle, which a shape of a file or a plot that is left out is not. */
fun SiteImport.isRemoved(shape: DraftShape): Boolean =
    shape.mark == Mark.LEFT_OUT && shape.type != null && isRemovable(shape)

/** Whether the shape of this obstacle can be drawn again (A85). */
fun SiteImport.canRedraw(shape: DraftShape): Boolean =
    isDraft && source.editedFrom != null && shape.mark == Mark.OBSTACLE && shape.origin == Origin.BY_HAND

/** Whether this obstacle can be removed from the site (A81). */
fun SiteImport.canRemove(shape: DraftShape): Boolean = shape.mark == Mark.OBSTACLE && isRemovable(shape)

/** A shape of the import's own file is marked as left out instead. */
private fun SiteImport.isRemovable(shape: DraftShape) = source.editedFrom != null || shape.origin == Origin.BY_HAND

private fun SiteImport.refuseFromAFile() = refuseUnless(source.editedFrom != null, Refusal.IMPORT_FROM_A_FILE)

private fun refuseUnusable(problem: DrawnShapeProblem?) {
    refuseUnless(problem != DrawnShapeProblem.NOT_DRAWN_SO, Refusal.CANNOT_BE_THAT)
    refuseUnless(problem == null, Refusal.SHAPE_NOT_USABLE)
}
