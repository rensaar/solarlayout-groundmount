package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.Drawn.at
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.locationtech.jts.geom.Coordinate

/** What a new land file does to the obstacles that were added by hand (Q88). */
class KeptObstaclesTest {
    private val field = rectangle(0, 0, 100, 100)
    private val rules = SetbackRules(Setbacks.table)
    private val tree = byHand("Old banyan", point(50, 50), ObstacleKind.TREE)

    private fun byHand(
        name: String,
        shape: Shape,
        kind: ObstacleKind,
    ) = ConfirmedObstacle(null, name, shape, Drawn.facts(kind, shape), Origin.BY_HAND)

    /** A site with 1 plot and these [obstacles]. */
    private fun site(vararg obstacles: ConfirmedObstacle) =
        Drawn.newSite(Drawn.land(field, obstacles = obstacles.toList())).revision

    /** A draft of a new file with these [plots] and then the [others], which have no mark. */
    private fun newFile(
        current: SiteRevision,
        vararg plots: AreaShape,
        others: List<Shape> = emptyList(),
    ) = plots.indices.fold(draft(*plots, *others.toTypedArray(), current = current)) { draft, i ->
        if (draft[i + 1].mark == Mark.PLOT) draft else draft.markAsPlot(i + 1)
    }

    private fun SiteImport.markAsPlot(place: Int): SiteImport {
        val marked = mark(place, Mark.PLOT)
        return if (marked[place].match?.state == MatchState.PROPOSED) marked.markAsNew(place, names, now) else marked
    }

    /** The names of the obstacles added by hand that the import shows as kept. */
    private val SiteImport.kept get() =
        reviewed(rules)
            .import.shapes
            .filter { it.origin == Origin.BY_HAND && it.mark == Mark.OBSTACLE }
            .map { it.name }

    private val SiteImport.dropped get() = reviewed(rules).droppedObstacles

    private val SiteImport.ifNew get() = reviewed(rules).ifNew

    /** Where the obstacle with this [name] added by hand is in the draft. */
    private fun SiteImport.placeOf(name: String) =
        shapes.single { it.origin == Origin.BY_HAND && it.name == name }.place

    private fun SiteImport.changeTo(
        id: LandId,
        current: SiteRevision,
    ) = reviewed(rules)
        .import
        .changesAgainst(current)
        .single { it.id == id }
        .kind

    private fun SiteImport.obstacles() = confirm(1, now).land.obstacles

    @Test
    fun `an obstacle on the new land is the same obstacle in the new revision, and is unchanged`() {
        val current = site(tree)
        val before = current.obstacles.single()

        val draft = newFile(current, rectangle(20, 20, 300, 300))

        draft.kept shouldContainExactly listOf("Old banyan")
        draft.dropped shouldBe 0
        draft.changeTo(before.id, current) shouldBe ChangeKind.UNCHANGED
        draft.obstacles() shouldContainExactly
            listOf(ConfirmedObstacle(before.id, "Old banyan", before.shape, before.facts, Origin.BY_HAND))
    }

    @Test
    fun `one near the new land is kept, and one further away is dropped and shows as removed`() {
        val current =
            site(
                byHand("Near", point(430, 50), ObstacleKind.TREE),
                byHand("Across", rectangle(390, 0, 50, 5), ObstacleKind.BUILDING),
                byHand("Far", point(460, 50), ObstacleKind.TREE),
            )
        val far = current.obstacles.single { it.name == "Far" }

        val draft = newFile(current, rectangle(200, 0, 200, 100))

        draft.kept shouldContainExactly listOf("Near", "Across")
        draft.dropped shouldBe 1
        draft.changeTo(far.id, current) shouldBe ChangeKind.REMOVED
        draft.obstacles().map { it.name } shouldContainExactly listOf("Near", "Across")
    }

    @Test
    fun `without a plot none is kept or dropped yet`() {
        val draft = draft(rectangle(500, 0, 100, 100), current = site(tree))

        draft.kept.shouldBeEmpty()
        draft.dropped.shouldBeNull()
    }

    @Test
    fun `Undo and Redo of a plot bring back what is kept and dropped, and a removed one stays removed`() {
        val current = site(tree, byHand("Hut", rectangle(60, 60, 5, 5), ObstacleKind.BUILDING))
        val both = newFile(current, rectangle(20, 20, 300, 300), rectangle(1000, 0, 100, 100))
        val removed = both.removeObstacle(both.placeOf("Hut"), now)

        val elsewhere = removed.mark(1, Mark.LEFT_OUT)
        val undone = elsewhere.undo(now)
        val redone = undone.redo(now)

        (removed.kept to removed.dropped) shouldBe (listOf("Old banyan") to 0)
        (elsewhere.kept to elsewhere.dropped) shouldBe (emptyList<String>() to 1)
        (undone.kept to undone.dropped) shouldBe (listOf("Old banyan") to 0)
        (redone.kept to redone.dropped) shouldBe (emptyList<String>() to 1)
        undone.undo(now).kept shouldContainExactly listOf("Old banyan", "Hut")
        undone.bringBackObstacle(undone.placeOf("Hut"), now).kept shouldContainExactly listOf("Old banyan", "Hut")
    }

    @Test
    fun `while a shape of the file may be the same obstacle, it is neither kept nor dropped`() {
        val current = site(tree)
        val id = current.obstacles.single().id
        val asked = newFile(current, rectangle(20, 20, 300, 300), others = listOf(point(53, 50)))
        val elsewhere = newFile(current, rectangle(500, 0, 100, 100), others = listOf(point(53, 50)))

        val same = asked.confirmMatch(2, id, current, now)
        val different =
            asked.markAsNew(2, names, now).describe(2, "Sapling", ObstacleDescription(ObstacleKind.TREE), now)

        asked[2].match shouldBe Match(id, MatchState.PROPOSED)
        (asked.kept to asked.dropped) shouldBe (emptyList<String>() to 0)
        (same.kept to same.dropped) shouldBe (emptyList<String>() to 0)
        same.obstacles().map { it.id to it.origin } shouldContainExactly listOf(id to Origin.FILE)
        same.undo(now).markAsNew(2, names, now).kept shouldContainExactly listOf("Old banyan")
        different.kept shouldContainExactly listOf("Old banyan")
        different.obstacles().map { it.id } shouldContainExactly listOf(null, id)
        asked.mark(2, Mark.LEFT_OUT).kept shouldContainExactly listOf("Old banyan")
        elsewhere.markAsNew(2, names, now).dropped shouldBe 1
    }

    @Test
    fun `a question says what No does to the obstacle or plot that the site has, and No does it`() {
        val well = ConfirmedObstacle(null, "Well", point(80, 80), Drawn.facts(ObstacleKind.OTHER, point(80, 80)))
        val current = site(tree, byHand("Far", point(460, 50), ObstacleKind.TREE), well)
        val ids = current.obstacles.map { it.id }
        val near = listOf(point(53, 50), point(463, 50), point(83, 80))
        val asked = newFile(current, rectangle(20, 20, 300, 300), others = near)

        asked.ifNew shouldBe mapOf(2 to IfNew.KEPT, 3 to IfNew.DROPPED, 4 to IfNew.REMOVED)
        val answered = (2..4).map { asked.markAsNew(it, names, now) }
        answered.zip(ids) { draft, id -> draft.changeTo(id, current) } shouldContainExactly
            listOf(ChangeKind.UNCHANGED, ChangeKind.REMOVED, ChangeKind.REMOVED)
        answered.map { it.dropped } shouldContainExactly listOf(0, 1, 0)

        val plot = draft(rectangle(10, 0, 100, 100), current = current).mark(1, Mark.PLOT)
        plot.ifNew shouldBe mapOf(1 to IfNew.REMOVED)
    }

    @Test
    fun `what No does follows the plots, and what the user did with the obstacle before`() {
        val asked = newFile(site(tree), rectangle(20, 20, 300, 300), others = listOf(point(53, 50)))
        val leftOut = asked.mark(2, Mark.LEFT_OUT)

        val askedAgain = leftOut.removeObstacle(leftOut.placeOf("Old banyan"), now).mark(2, Mark.OBSTACLE)

        asked.mark(1, Mark.LEFT_OUT).ifNew shouldBe emptyMap()
        leftOut.ifNew shouldBe emptyMap()
        askedAgain.ifNew shouldBe mapOf(2 to IfNew.REMOVED)
        askedAgain.markAsNew(2, names, now).kept.shouldBeEmpty()
    }

    @Test
    fun `choosing the shape of another question keeps the obstacle that is no longer asked about`() {
        val current = site(tree, byHand("Young banyan", point(60, 50), ObstacleKind.TREE))
        val others = listOf(point(52, 50), point(62, 50))
        val asked = newFile(current, rectangle(20, 20, 300, 300), others = others)

        val chosen = asked.confirmMatch(3, current.obstacles.first().id, current, now)

        asked.ifNew shouldBe mapOf(2 to IfNew.KEPT, 3 to IfNew.KEPT)
        chosen.ifNew shouldBe emptyMap()
        chosen.kept shouldContainExactly listOf("Young banyan")
    }

    @Test
    fun `an identical shape in the file takes its place`() {
        val current = site(tree)

        val draft = newFile(current, rectangle(20, 20, 300, 300), others = listOf(tree.shape))

        (draft.kept to draft.dropped) shouldBe (emptyList<String>() to 0)
        draft.obstacles().map { it.id to it.origin } shouldContainExactly
            listOf(current.obstacles.single().id to Origin.FILE)
    }

    @Test
    fun `its name and facts can be changed, and its shape cannot`() {
        val current = site(tree)
        val draft = newFile(current, rectangle(20, 20, 300, 300))
        val place = draft.placeOf("Old banyan")
        val taller = ObstacleDescription(ObstacleKind.TREE, height = Length(14.0), canopyWidth = Length(9.0))

        val described = draft.describe(place, "Tall banyan", taller, now)

        described.obstacles().single().let { it.name to it.facts.height } shouldBe ("Tall banyan" to Length(14.0))
        described.changeTo(current.obstacles.single().id, current) shouldBe ChangeKind.CORRECTED
        draft.canRedraw(draft[place]) shouldBe false
    }

    @Test
    fun `what the user does with the file's shapes leaves it alone`() {
        val pond = byHand("Pond", rectangle(30, 30, 40, 40), ObstacleKind.WATER_BODY)
        val current = site(tree, pond)
        val draft = newFile(current, rectangle(20, 20, 300, 300), others = listOf(point(1, 1)))
        val everything = Selection.MapArea(at(-500.0, -500.0), at(500.0, 500.0))

        val marked = draft.mark(everything, Mark.PLOT, names, now)

        marked.kept shouldContainExactly listOf("Old banyan", "Pond")
        draft.leftOut.map { it.place } shouldContainExactly listOf(2)
        draft.mark(everything, Mark.LEFT_OUT, names, now).leftOut.map { it.place } shouldContainExactly listOf(1, 2)
        val choices = checkNotNull(draft.matchCandidates(current.obstacles.first().id, current))
        (choices.candidates + choices.notCandidates).map { it.place }.sorted() shouldContainExactly listOf(1, 2)
        val place = draft.placeOf("Pond")
        val withOthers = draft.mark(Selection.Places(1, 2, place), Mark.LEFT_OUT, names, now)
        withOthers.leftOut.map { it.place } shouldContainExactly listOf(1, 2)
        withOthers.shapes.last() shouldBe draft.shapes.last()
        listOf<() -> SiteImport>(
            { draft.mark(place, Mark.PLOT) },
            { draft.markAsNew(place, names, now) },
            { draft.confirmMatch(place, current.obstacles.first().id, current, now) },
        ).map { shouldThrow<ChangeRefused> { it() }.reason } shouldContainExactly
            listOf(Refusal.CANNOT_BE_THAT, Refusal.NO_SUCH_MATCH, Refusal.NO_SUCH_MATCH)
    }

    @Test
    fun `it is never suggested as land, also when the outlines are found again`() {
        val pond = byHand("Pond", rectangle(500, 500, 400, 400), ObstacleKind.WATER_BODY)
        val crossed = AreaShape(path(0 to 0, 100 to 100, 100 to 0, 0 to 100, 0 to 0))

        val draft = draft(crossed, current = site(pond))
        val fixed = draft.resolve(1, Resolution.KeepPart(0), site(pond), now)

        fixed.suggestedOutlines.flatMap { it.places } shouldContainExactly listOf(1)
    }

    @Test
    fun `new land in another part of the world drops it`() {
        val sydney = Position(151.2, -33.8)
        val current = site(tree)
        val land =
            LocalPlane(sydney).let { plane ->
                AreaShape(
                    listOf(0.0 to 0.0, 90.0 to 0.0, 90.0 to 90.0, 0.0 to 90.0, 0.0 to 0.0)
                        .map { (x, y) -> plane.positionOf(Coordinate(x, y)) },
                )
            }

        newFile(current, land).dropped shouldBe 1
    }
}
