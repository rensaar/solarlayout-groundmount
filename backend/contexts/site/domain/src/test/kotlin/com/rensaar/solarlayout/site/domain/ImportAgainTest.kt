package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.domain.ChangeKind.ADDED
import com.rensaar.solarlayout.site.domain.ChangeKind.CORRECTED
import com.rensaar.solarlayout.site.domain.ChangeKind.REMOVED
import com.rensaar.solarlayout.site.domain.ChangeKind.UNCHANGED
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.path
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import com.rensaar.solarlayout.site.domain.MatchState.CONFIRMED
import com.rensaar.solarlayout.site.domain.MatchState.IDENTICAL
import com.rensaar.solarlayout.site.domain.MatchState.PROPOSED
import com.rensaar.solarlayout.site.domain.NotCandidateCause.JOINED_NOT_OBSTACLE
import com.rensaar.solarlayout.site.domain.NotCandidateCause.KIND
import com.rensaar.solarlayout.site.domain.NotCandidateCause.NO_OVERLAP
import com.rensaar.solarlayout.site.domain.NotCandidateCause.ONLY_LEFT_OUT
import com.rensaar.solarlayout.site.domain.NotCandidateCause.POINT_NOT_PLOT
import com.rensaar.solarlayout.site.domain.NotCandidateCause.TOO_FAR
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContain
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import kotlin.math.roundToInt

/** A draft for a project that has a site: which shape is which plot or obstacle of the current revision. */
class ImportAgainTest {
    private val field = rectangle(0, 0, 100, 100)
    private val roadLine = line(50 to -50, 50 to 150)
    private val roadFacts = Drawn.facts(ObstacleKind.ROAD, line(0 to 0, 1 to 0), width = 6.0)
    private val rules = SetbackRules(Setbacks.table)

    private fun obstacle(
        shape: Shape,
        facts: ObstacleFacts = roadFacts,
    ) = ConfirmedObstacle(null, "Main road", shape, facts)

    private fun obstacle(
        shape: Shape,
        kind: ObstacleKind,
    ) = obstacle(shape, Drawn.facts(kind, shape))

    private fun revision(
        vararg plots: AreaShape,
        obstacles: List<ConfirmedObstacle> = emptyList(),
    ) = Drawn.newSite(Drawn.land(*plots, obstacles = obstacles)).revision

    private fun SiteImport.confirmMatch(
        place: Int,
        id: LandId,
        current: SiteRevision,
    ) = confirmMatch(place, id, current, now)

    private fun SiteImport.markAsNew(place: Int) = markAsNew(place, names, now)

    private fun SiteImport.problems() = shouldThrow<ConfirmationRefused> { confirm(startedFrom, now) }.problems

    private fun SiteImport.changes(current: SiteRevision) =
        changesAgainst(current).map { Triple(it.kind, it.id, it.place) }

    @Test
    fun `an identical shape starts marked as what it was, with its name and facts`() {
        val current = revision(field, obstacles = listOf(obstacle(roadLine)))
        val (plot, road) = current.plots.single() to current.obstacles.single()

        val draft = draft(point(500, 500), roadLine, field, current = current)

        draft[1].match.shouldBeNull()
        draft[2].match shouldBe Match(road.id, IDENTICAL)
        draft[2].name shouldBe "Main road"
        draft[3].match shouldBe Match(plot.id, IDENTICAL)
        draft[3].name shouldBe "Plot 1"
        val land = draft.confirm(1, now).land
        land.plots shouldContainExactly listOf(ConfirmedPlot(plot.id, "Plot 1", field))
        land.obstacles shouldContainExactly listOf(ConfirmedObstacle(road.id, "Main road", roadLine, roadFacts))
        draft.changes(current) shouldContainExactlyInAnyOrder
            listOf(Triple(UNCHANGED, plot.id, 3), Triple(UNCHANGED, road.id, 2))
    }

    @Test
    fun `corners within 1 cm are identical, whatever corner or direction they start from`() {
        val current = revision(field, rectangle(200, 0, 50, 50))
        val turned = AreaShape(path(100 to 100.009, 100 to 0, 0 to 0, 0 to 100, 100 to 100.009))
        val moved = rectangle(200, 0, 50, 50.02)

        val draft = draft(turned, moved, current = current)

        draft[1].match?.state shouldBe IDENTICAL
        draft[2].match?.state shouldBe PROPOSED
    }

    @Test
    fun `a plot drawn as an open line in the file is still identical`() {
        val field = rectangle(0, 0, 100, 80)
        val current = revision(field)

        val draft = draft(LineShape(field.outer.dropLast(1)), current = current)

        draft[1].match?.state shouldBe IDENTICAL
        draft[1].mark shouldBe Mark.PLOT
        draft[1].hasOpenDefect shouldBe false
    }

    @Test
    fun `a corrected plot is proposed, and the draft waits for the answer`() {
        val current = revision(field)
        val plot = current.plots.single()
        val corrected = rectangle(0, 0, 100, 90)

        val draft = draft(corrected, current = current)
        val confirmed = draft.confirmMatch(1, plot.id, current)

        draft[1].match shouldBe Match(plot.id, PROPOSED)
        draft[1].mark.shouldBeNull()
        draft.problems() shouldContainExactlyInAnyOrder
            listOf(Problem(ProblemKind.UNANSWERED_MATCH, 1), Problem(ProblemKind.NO_PLOT))
        // Marking it as a plot does not say which plot it is.
        draft.mark(1, Mark.PLOT).problems() shouldContainExactly listOf(Problem(ProblemKind.UNANSWERED_MATCH, 1))
        confirmed[1].match shouldBe Match(plot.id, CONFIRMED)
        confirmed.confirm(1, now).land.plots shouldContainExactly listOf(ConfirmedPlot(plot.id, "Plot 1", corrected))
        confirmed.changes(current) shouldContainExactly listOf(Triple(CORRECTED, plot.id, 1))
    }

    @Test
    fun `a proposed match can be refused as a new plot, or left out`() {
        val current = revision(field)
        val plot = current.plots.single()
        val draft = draft(rectangle(0, 0, 100, 90), rectangle(300, 0, 50, 50), current = current)

        val asNew = draft.markAsNew(1)
        val leftOut = draft.mark(1, Mark.LEFT_OUT).mark(2, Mark.PLOT)

        asNew
            .confirm(1, now)
            .land.plots
            .map { it.id } shouldContainExactly listOf(null)
        asNew.changes(current) shouldContainExactlyInAnyOrder
            listOf(Triple(REMOVED, plot.id, null), Triple(ADDED, null, 1))
        leftOut
            .confirm(1, now)
            .land.plots
            .map { it.id } shouldContainExactly listOf(null)
        leftOut.changes(current) shouldContainExactlyInAnyOrder
            listOf(Triple(REMOVED, plot.id, null), Triple(ADDED, null, 2))
        shouldThrow<ChangeRefused> { draft.markAsNew(2) }.reason shouldBe Refusal.NO_SUCH_MATCH
    }

    @Test
    fun `on a split the largest piece is proposed, and the user can choose another`() {
        val current = revision(field)
        val plot = current.plots.single()

        val draft = draft(rectangle(0, 0, 100, 40), rectangle(0, 40, 100, 60), current = current)
        val other = draft.confirmMatch(1, plot.id, current)

        draft[1].match.shouldBeNull()
        draft[2].match shouldBe Match(plot.id, PROPOSED)
        other[1].match shouldBe Match(plot.id, CONFIRMED)
        other[2].match.shouldBeNull()
    }

    @Test
    fun `a match gives how much of the plot it covers, and so does each shape the user can choose instead`() {
        val current = revision(field, obstacles = listOf(obstacle(roadLine)))
        val (plot, road) = current.plots.single() to current.obstacles.single()

        val draft =
            draft(
                rectangle(0, 0, 100, 40),
                rectangle(0, 40, 100, 60),
                point(10, 10),
                rectangle(500, 500, 50, 50),
                current = current,
            )

        val overlaps = draft.shapes.matchOverlaps(current)
        val choices = draft.matchCandidates(plot.id, current).shouldNotBeNull()
        val candidates = choices.candidates

        overlaps.keys shouldBe setOf(2)
        overlaps.getValue(2) shouldBe (0.6 plusOrMinus 1e-6)
        // The point lies on the plot, but cannot be it.
        candidates.map { it.place } shouldContainExactly listOf(2, 1)
        candidates.map { it.overlap }.last() shouldBe (0.4 plusOrMinus 1e-6)
        // Each other shape says why it cannot be the plot (A38).
        choices.notCandidates shouldContainExactly
            listOf(NotCandidate(3, POINT_NOT_PLOT), NotCandidate(4, NO_OVERLAP))
        // No shape is a line, as the road is, and a revision without the plot or obstacle has no candidates for it.
        val forRoad = draft.matchCandidates(road.id, current).shouldNotBeNull()
        forRoad.candidates.shouldBeEmpty()
        forRoad.notCandidates.map { it.cause }.toSet() shouldBe setOf(KIND)
        forRoad.notCandidates.map { it.place } shouldContainExactly listOf(1, 2, 3, 4)
        draft.matchCandidates(revision(field).plots.single().id, current).shouldBeNull()
    }

    @Test
    fun `an identical shape covers all of its plot, and a matched line has no overlap`() {
        val current = revision(field, obstacles = listOf(obstacle(roadLine)))

        val draft = draft(roadLine, field, current = current)

        draft.shapes.matchOverlaps(current).keys shouldBe setOf(2)
        draft.shapes.matchOverlaps(current).getValue(2) shouldBe (1.0 plusOrMinus 1e-9)
    }

    @Test
    fun `a line or a point gives its distance instead, and the shapes to choose lie within 10 m, nearest first`() {
        val well = obstacle(point(300, 300), ObstacleKind.OTHER)
        val current = revision(field, obstacles = listOf(obstacle(roadLine), well))
        val (road, wellInSite) = current.obstacles
        val far = line(59 to -50, 59 to 150)
        val turnsAway = line(50 to -50, 70 to 150)

        val draft =
            draft(far, line(53 to -50, 53 to 150), turnsAway, point(307, 300), field, current = current)

        val distances = draft.shapes.matchDistances(current)
        val choices = draft.matchCandidates(road.id, current).shouldNotBeNull()
        val candidates = choices.candidates

        distances.keys shouldBe setOf(2, 4)
        distances.getValue(2).metres shouldBe (3.0 plusOrMinus 1e-3)
        distances.getValue(4).metres shouldBe (7.0 plusOrMinus 1e-3)
        draft.shapes.matchOverlaps(current).keys shouldBe setOf(5)
        // The line that turns away lies 20 m from the road at its end.
        candidates.map { it.place } shouldContainExactly listOf(2, 1)
        candidates[0].distance shouldBe distances.getValue(2)
        candidates[1].distance.shouldNotBeNull().metres shouldBe (9.0 plusOrMinus 1e-3)
        candidates.map { it.overlap } shouldContainExactly listOf(null, null)
        // The line that turns away comes with the limit it lies beyond; the point and the area are another kind.
        choices.notCandidates shouldContainExactly
            listOf(NotCandidate(3, TOO_FAR, Length(10.0)), NotCandidate(4, KIND), NotCandidate(5, KIND))
        draft
            .matchCandidates(wellInSite.id, current)
            .shouldNotBeNull()
            .candidates
            .map { it.place } shouldContainExactly
            listOf(4)
    }

    @Test
    fun `a corrected plot that can only be left out is not proposed, so the old plot is removed (Q56)`() {
        val current = revision(field)
        val plot = current.plots.single()

        val draft = draft(rectangle(0, 0, 100, 100, corners(40, -10, 20, 120)), current = current)

        draft[1].match.shouldBeNull()
        draft.readiness(1, current, rules).notices shouldContain Notice(NoticeKind.REMOVED)
        draft.matchCandidates(plot.id, current).shouldNotBeNull().notCandidates shouldContainExactly
            listOf(NotCandidate(1, ONLY_LEFT_OUT))
    }

    @Test
    fun `points joined into a plot cannot be an obstacle drawn as an area, and a point cannot be either`() {
        val pond = obstacle(rectangle(40, 40, 20, 20), ObstacleKind.WATER_BODY)
        val current = revision(field, obstacles = listOf(pond))

        val draft = draft(point(30, 30), point(70, 30), point(70, 70), point(30, 70), current = current)

        val choices = draft.matchCandidates(current.obstacles.single().id, current).shouldNotBeNull()
        choices.candidates.shouldBeEmpty()
        choices.notCandidates shouldContainExactly
            (1..4).map { NotCandidate(it, KIND) } + NotCandidate(5, JOINED_NOT_OBSTACLE)
    }

    @Test
    fun `a split plot names all its pieces, marked or not, the largest first (A35, A63)`() {
        val current = revision(field)
        val plot = current.plots.single()
        // The small piece is half outside the old plot. The pond is inside the large one, whichever is the plot.
        val (small, large, pond) =
            listOf(
                rectangle(-100, 0, 200, 40),
                rectangle(0, 40, 100, 60),
                rectangle(9, 50, 9, 9),
            )
        val draft = draft(large, small, pond, rectangle(300, 0, 50, 50), current = current)

        fun SiteImport.pieces() = splitPlots(current).singleOrNull()?.pieces.orEmpty()

        val split = draft.splitPlots(current).single()
        (split.id to split.name) shouldBe (plot.id to plot.name)
        split.pieces.map { it.place to it.isMatched } shouldContainExactly listOf(2 to false, 1 to true)
        split.pieces.map { it.area.squareMetres.roundToInt() } shouldContainExactly listOf(8_000, 6_000)
        split.pieces.map { (it.share * 100).roundToInt() } shouldContainExactly listOf(40, 60)

        draft
            .confirmMatch(2, plot.id, current)
            .pieces()
            .map { it.place to it.isMatched } shouldContainExactly listOf(2 to true, 1 to false)
        draft.mark(2, Mark.PLOT).pieces().map { it.mark } shouldContainExactly listOf(Mark.PLOT, null)
        // Nothing is split when the whole plot is left out, or stays the same: the list of changes says so.
        draft.mark(1, Mark.LEFT_OUT).pieces().shouldBeEmpty()
        draft(field, pond, current = current).pieces().shouldBeEmpty()
    }

    @Test
    fun `a piece that nobody has marked is a notice until the user marks it or leaves it out`() {
        val current = revision(field)
        val draft = draft(rectangle(0, 0, 100, 40), rectangle(0, 40, 100, 60), current = current)

        fun SiteImport.splitNotices() =
            readiness(current.number, current, SetbackRules(Setbacks.table)).notices.filter {
                it.kind == NoticeKind.SPLIT_PLOT
            }

        draft.splitNotices() shouldContainExactly listOf(Notice(NoticeKind.SPLIT_PLOT, 1))
        draft.mark(1, Mark.PLOT).splitNotices().shouldBeEmpty()
        draft.mark(1, Mark.LEFT_OUT).splitNotices().shouldBeEmpty()
    }

    @Test
    fun `a plot that the new file draws as a closed line can be split too`() {
        val current = revision(field)
        val edge = line(0 to 0, 60 to 0, 60 to 100, 0 to 100, 0 to 0)

        val split = draft(edge, rectangle(60, 0, 40, 100), current = current).splitPlots(current).single()

        split.pieces.map { it.place to it.isMatched } shouldContainExactly listOf(1 to true, 2 to false)
    }

    @Test
    fun `a piece joined from 2 areas is 1 piece, not 3`() {
        val current = revision(field)
        val draft =
            draft(rectangle(0, 0, 100, 60), rectangle(0, 70, 50, 30), rectangle(50, 70, 50, 30), current = current)

        val accepted = draft.acceptOutlines(setOf(1, 2), ObstacleWords(ObstacleWordList.words), names, current, now)

        accepted
            .splitPlots(current)
            .single()
            .pieces
            .map { it.place } shouldContainExactly listOf(1, 4)
    }

    @Test
    fun `a plot that the confirmation removes is a notice, whether its shape is left out or picked for another`() {
        val current = revision(rectangle(0, 0, 100, 100), rectangle(100, 0, 100, 100))
        val (first, second) = current.plots
        val draft = draft(rectangle(0, 0, 100, 100), rectangle(110, 0, 100, 100), current = current)

        fun SiteImport.removed() =
            readiness(current.number, current, SetbackRules(Setbacks.table)).notices.filter {
                it.kind == NoticeKind.REMOVED
            }

        // The second plot's corrected shape counts as it until the match is answered.
        draft.removed().shouldBeEmpty()
        draft.mark(2, Mark.LEFT_OUT).removed() shouldContainExactly listOf(Notice(NoticeKind.REMOVED))
        // Picking the first plot's shape for the second leaves the first with none.
        draft.confirmMatch(1, second.id, current).removed() shouldContainExactly listOf(Notice(NoticeKind.REMOVED))
        draft.confirmMatch(1, second.id, current).changes(current) shouldContain Triple(REMOVED, first.id, null)
    }

    @Test
    fun `on a merge the plot with the larger part keeps its ID and the other is removed`() {
        val current = revision(rectangle(0, 0, 100, 40), rectangle(0, 40, 100, 60))
        val (small, large) = current.plots

        val draft = draft(field, current = current)

        draft[1].match shouldBe Match(large.id, PROPOSED)
        draft.changes(current) shouldContainExactlyInAnyOrder
            listOf(Triple(CORRECTED, large.id, 1), Triple(REMOVED, small.id, null))
    }

    @Test
    fun `an area is proposed only when it covers at least half of the plot or the obstacle (Q65)`() {
        val pond = obstacle(rectangle(300, 300, 20, 20), ObstacleKind.WATER_BODY)
        val current = revision(field, obstacles = listOf(pond))

        val halves = draft(rectangle(49.9, 0, 100, 100), rectangle(309.9, 300, 20, 20), current = current)
        val less = draft(rectangle(50.1, 0, 100, 100), rectangle(310.1, 300, 20, 20), current = current)

        halves.shapes.map { it.match?.state } shouldContainExactly listOf(PROPOSED, PROPOSED)
        less.shapes.map { it.match } shouldContainExactly listOf(null, null)
        // The user can still choose a shape that covers less.
        val plot = current.plots.single()
        less.confirmMatch(1, plot.id, current)[1].match shouldBe Match(plot.id, CONFIRMED)
    }

    @Test
    fun `pieces that cover at least half of a plot together propose the largest of them (Q67)`() {
        val current = revision(field)
        val plot = current.plots.single()
        val (south, north) = rectangle(0, 0, 100, 45) to rectangle(0, 54, 100, 46)

        draft(south, north, current = current).shapes.map { it.match } shouldContainExactly
            listOf(null, Match(plot.id, PROPOSED))
        draft(south, rectangle(0, 54, 100, 4), current = current).shapes.map { it.match } shouldContainExactly
            listOf(null, null)
        // The same piece drawn twice covers its land once.
        draft(south, south, current = current).shapes.map { it.match } shouldContainExactly listOf(null, null)
        // A piece is drawn as an area (A35), so lines do not add up.
        draft(
            LineShape(south.outer),
            LineShape(north.outer),
            current = current,
        ).shapes.map { it.match } shouldContainExactly
            listOf(null, null)
    }

    @Test
    fun `small areas inside a plot that cover little of it are neither proposed nor its pieces (Q65, A35)`() {
        val current = revision(field)

        val draft = draft(rectangle(10, 10, 8, 10), rectangle(40, 40, 8, 10), current = current)

        draft.shapes.map { it.match } shouldContainExactly listOf(null, null)
        draft.splitPlots(current).shouldBeEmpty()
        draft.readiness(1, current, rules).notices shouldContain Notice(NoticeKind.REMOVED)
    }

    @Test
    fun `a piece that the user closes counts with the other pieces`() {
        val current = revision(rectangle(0, 0, 400, 400))
        val openPiece = AreaShape(path(0 to 210, 400 to 210, 400 to 400, 0 to 400))
        val draft = draft(rectangle(0, 0, 400, 180), openPiece, current = current)

        val closed = draft.resolve(2, Resolution.CloseWithStraightLine, current, now)

        draft.shapes.map { it.match } shouldContainExactly listOf(null, null)
        closed.shapes.map { it.match } shouldContainExactly
            listOf(null, Match(current.plots.single().id, PROPOSED))
    }

    @Test
    fun `an obstacle is matched with the same kind of shape within 10 m, by the largest distance`() {
        val well = obstacle(point(300, 300), ObstacleKind.OTHER)
        val current = revision(field, obstacles = listOf(obstacle(roadLine), well))
        val (road, wellInSite) = current.obstacles
        val near = line(59 to -50, 59 to 150)
        val turnsAway = line(50 to -50, 70 to 150)

        val draft = draft(field, turnsAway, near, point(307, 300), line(307 to 300, 306 to 301), current = current)

        draft[2].match.shouldBeNull()
        draft[3].match shouldBe Match(road.id, PROPOSED)
        draft[4].match shouldBe Match(wellInSite.id, PROPOSED)
        draft[5].match.shouldBeNull()
        val confirmed = draft.confirmMatch(3, road.id, current)
        confirmed[3].type shouldBe roadFacts.type
        confirmed[3].width shouldBe Length(6.0)
        // A road drawn as a line is never a point.
        shouldThrow<ChangeRefused> { draft.confirmMatch(4, road.id, current) }.reason shouldBe Refusal.CANNOT_BE_THAT
    }

    @Test
    fun `an obstacle drawn as an area is matched by overlap, after the plots`() {
        val pond = obstacle(rectangle(20, 20, 30, 30), ObstacleKind.WATER_BODY)
        val current = revision(field, obstacles = listOf(pond))

        val draft = draft(rectangle(20, 20, 30, 31), rectangle(0, 0, 100, 101), current = current)

        draft[1].match shouldBe Match(current.obstacles.single().id, PROPOSED)
        draft[2].match shouldBe Match(current.plots.single().id, PROPOSED)
    }

    @Test
    fun `a correction says whether the shape, the name or the facts changed`() {
        val current = revision(field, rectangle(300, 0, 50, 50), obstacles = listOf(obstacle(roadLine)))
        val draft = draft(field, roadLine, rectangle(300, 0, 50, 40), current = current)
        val wider = ObstacleDescription(ObstacleKind.ROAD, width = Length(7.0))

        val changed = draft.describe(1, "North field", null, now).describe(2, "Main road", wider, now)

        changed.changesAgainst(current).map { it.kind to it.corrected } shouldContainExactly
            listOf(
                CORRECTED to setOf(Correction.NAME),
                // Confirming the proposed match would keep the plot's name, so only the shape changes.
                CORRECTED to setOf(Correction.SHAPE),
                CORRECTED to setOf(Correction.FACTS),
            )
    }

    @Test
    fun `a boundary that the user closes or joins is matched too`() {
        val corners = path(0 to 0, 200 to 0, 200 to 200, 0 to 200)
        val current = revision(AreaShape(corners + corners.first()))
        val plot = current.plots.single()

        val closed =
            draft(LineShape(corners), current = current)
                .mark(1, Mark.PLOT)
                .resolve(1, Resolution.CloseWithStraightLine, current, now)
        val joined =
            draft(*corners.map(::PointShape).toTypedArray(), point(900, 900), current = current)
                .joinPoints(Selection.Places(1, 2, 3, 4), names, current, now)

        closed[1].match shouldBe Match(plot.id, IDENTICAL)
        joined.shapes.last().match shouldBe Match(plot.id, IDENTICAL)
        joined.shapes.filter { it.match?.id == plot.id }.size shouldBe 1
    }

    @Test
    fun `a draft cannot be confirmed once the site has moved on`() {
        val draft = draft(field, current = revision(field))

        shouldThrow<ConfirmationRefused> { draft.confirm(2, now) }
            .problems shouldContainExactly listOf(Problem(ProblemKind.OUT_OF_DATE))
    }

    @Test
    fun `a project with a change in progress starts no second, from a file or from the current revision`() {
        val current = revision(field)
        val open = SiteImportId.next(Drawn.ids)
        val project = ProjectToChange(Drawn.tenant, Drawn.project, open)
        val shape = UploadedShape("Field", emptyList(), field)
        val land = UploadedLand(listOf(shape), emptyList(), Source(now, Drawn.user))
        val imports = NewImports(Drawn.ids, names)

        shouldThrow<ChangeInProgress> {
            imports.fromFile(project, land, current, now)
        }.importId shouldBe open
        shouldThrow<ChangeInProgress> {
            imports.fromCurrentRevision(project, current, Drawn.user, now)
        }.importId shouldBe open
    }

    @Test
    fun `a draft from the current revision needs nothing but a change of names and facts`() {
        val current =
            revision(
                field,
                obstacles = listOf(obstacle(roadLine), obstacle(Drawn.point(5, 5), ObstacleKind.TREE)),
            )
        val draft =
            NewImports(
                Drawn.ids,
                names,
            ).fromCurrentRevision(ProjectToChange(Drawn.tenant, Drawn.project, null), current, Drawn.user, now)

        draft.changesAgainst(current).map { it.kind } shouldContainExactly listOf(UNCHANGED, UNCHANGED, UNCHANGED)
        val land = draft.describe(1, "North field", null, now).confirm(1, now).land
        land.plots shouldContainExactly listOf(ConfirmedPlot(current.plots.single().id, "North field", field))
        land.obstacles.map { it.id } shouldContainExactly current.obstacles.map { it.id }
        land.source.editedFrom shouldBe 1
        land.source.file.shouldBeNull()

        draft.shapes.filter(draft::canJoin).shouldBeEmpty()
        for (change in listOf<(SiteImport) -> Unit>(
            { it.mark(1, Mark.LEFT_OUT) },
            { it.markAsNew(1) },
            { it.confirmMatch(1, current.plots.single().id, current) },
            { it.undoRepair(1, DefectKind.GAP, current, now) },
        )) {
            shouldThrow<ChangeRefused> { change(draft) }.reason shouldBe Refusal.SHAPES_ARE_FIXED
        }
    }

    @Test
    fun `importing the same real file again changes nothing`() {
        for (file in listOf("Solapur.kmz", "Budharmora.kmz", "KORETI.kml", "Salgar.kmz")) {
            val shapes = SampleFiles.areas(file).toTypedArray()
            val everything = Selection.Places(shapes.indices.map { it + 1 }.toSet())
            val land = draft(*shapes).mark(everything, Mark.PLOT, names, now).confirm(null, now).land
            val current = Drawn.newSite(land).revision

            val again = draft(*shapes, current = current)

            again.leftOut.shouldBeEmpty()
            again.changesAgainst(current).map { it.kind }.toSet() shouldContainExactly setOf(UNCHANGED)
        }
    }

    @Test
    fun `a file that splits a plot, and then 1 that merges it again, keep the ID of the largest piece`() {
        val whole = SampleFiles.areas("synthetic-one-plot.kml").single()
        val (west, east) = SampleFiles.areas("synthetic-split-plot.kml")
        val before = revision(whole)
        val plot = before.plots.single().id

        val split = draft(west, east, current = before)
        split.changesAgainst(before).map { it.kind to it.id } shouldContainExactly listOf(CORRECTED to plot)
        split.shapes.map { it.match?.id } shouldContainExactly listOf(plot, null)

        val pieces = revision(west, east)
        val (kept, gone) = pieces.plots.map { it.id }
        val merged = draft(whole, current = pieces)
        merged.changesAgainst(pieces).map { it.kind to it.id } shouldContainExactly
            listOf(CORRECTED to kept, REMOVED to gone)
    }
}
