package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Drawn.corners
import com.rensaar.solarlayout.site.domain.Drawn.draft
import com.rensaar.solarlayout.site.domain.Drawn.line
import com.rensaar.solarlayout.site.domain.Drawn.names
import com.rensaar.solarlayout.site.domain.Drawn.now
import com.rensaar.solarlayout.site.domain.Drawn.point
import com.rensaar.solarlayout.site.domain.Drawn.rectangle
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContain
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** Reviewing a draft from a file, up to its confirmation. */
class SiteImportTest {
    private val field = rectangle(0, 0, 100, 100)
    private val road = line(50 to -50, 50 to 150)
    private val rules = SetbackRules(Setbacks.table)

    private fun SiteImport.marked(
        selection: Selection,
        mark: Mark,
    ) = mark(selection, mark, names, now).shapes.filter { it.mark == mark }.map { it.place }

    private fun uploaded(
        shape: Shape,
        name: String?,
        vararg folder: String,
    ) = UploadedShape(name, folder.toList(), shape)

    private fun problemsOf(draft: SiteImport) = shouldThrow<ConfirmationRefused> { draft.confirm(null, now) }.problems

    @Test
    fun `a file without a shape makes no draft`() {
        shouldThrow<NoUsableShape> { draft() }
    }

    @Test
    fun `shapes are marked by folder, with the folders inside it`() {
        val draft =
            draft(
                listOf(
                    uploaded(field, "A", "Site", "Plots"),
                    uploaded(field, "B", "Site", "Plots", "North"),
                    uploaded(field, "C", "Site", "Plots for later"),
                ),
            )

        draft.marked(Selection.Folder(listOf("Site", "Plots")), Mark.PLOT) shouldContainExactly listOf(1, 2)
    }

    @Test
    fun `a map area takes the shapes wholly inside it`() {
        val draft = draft(field, rectangle(150, 0, 100, 100), point(20, 20))
        val area = Selection.MapArea(Drawn.at(-1.0, -1.0), Drawn.at(200.0, 101.0))

        draft.marked(area, Mark.OBSTACLE) shouldContainExactly listOf(1, 3)
        // A point cannot be a plot, so a selection passes over it.
        draft.marked(area, Mark.PLOT) shouldContainExactly listOf(1)
    }

    @Test
    fun `a map area passes over the shapes left out when the map does not show them`() {
        val draft = draft(field, rectangle(0, 0, 50, 50)).mark(2, Mark.LEFT_OUT)
        val area = Selection.MapArea(Drawn.at(-1.0, -1.0), Drawn.at(200.0, 101.0))

        draft.marked(area.copy(leftOut = false), Mark.OBSTACLE) shouldContainExactly listOf(1)
        draft.marked(area, Mark.OBSTACLE) shouldContainExactly listOf(1, 2)
    }

    @Test
    fun `a point on its own cannot be a plot`() {
        shouldThrow<ChangeRefused> { draft(field, point(20, 20)).mark(2, Mark.PLOT) }
            .reason shouldBe Refusal.CANNOT_BE_THAT
    }

    @Test
    fun `a shape that does not exist cannot be marked`() {
        shouldThrow<UnknownShape> { draft(field).mark(9, Mark.PLOT) }
    }

    @Test
    fun `a plot or an obstacle without a name gets one, and the user can change it`() {
        val draft = draft(listOf(uploaded(field, "Plot 1"), uploaded(field, null), uploaded(road, "  ")))
        val marked = draft.mark(1, Mark.PLOT).mark(2, Mark.PLOT).mark(3, Mark.OBSTACLE)

        draft[2].name.shouldBeNull()
        marked.shapes.map { it.name } shouldContainExactly listOf("Plot 1", "Plot 2", "Obstacle 1")
        marked.describe(2, " Plot 1 ", null, now)[2].name shouldBe "Plot 1"
        shouldThrow<InvalidInput> { marked.describe(2, " ", null, now) }
    }

    @Test
    fun `a joined plot is named when it is joined, and keeps the name when accepted (A39)`() {
        val draft = draft(point(0, 0), point(300, 0), point(300, 300))

        draft[4].name shouldBe "Plot 1"
        draft.mark(4, Mark.PLOT)[4].name shouldBe "Plot 1"
    }

    @Test
    fun `a file with only points makes 1 draft plot, which the user must accept`() {
        val draft = draft(point(0, 0), point(300, 0), point(300, 300), point(0, 300))
        val joined = draft[5]

        joined.joinedFrom shouldContainExactly listOf(1, 2, 3, 4)
        joined.mark.shouldBeNull()
        // The last point joins the first at any distance: here 300 m.
        draft.closingLengths().keys shouldContainExactly setOf(5)
        draft.closingLengths().getValue(5).metres shouldBe (300.0 plusOrMinus 0.01)
        joined.defects.shouldBeEmpty()
        joined.measuredArea.shouldNotBeNull().squareMetres shouldBe (90_000.0 plusOrMinus 5.0)
        problemsOf(draft) shouldContainExactly listOf(Problem(ProblemKind.NO_PLOT))
        draft.leftOut shouldHaveSize 4

        val accepted = draft.mark(5, Mark.PLOT)
        accepted.leftOut.shouldBeEmpty()
        accepted
            .confirm(null, now)
            .land.plots
            .single()
            .name shouldBe "Plot 1"
    }

    @Test
    fun `a mark a shape cannot take is off, with the cause a match would give (A27, Q29, Q56)`() {
        val points = draft(point(0, 0), point(300, 0), point(300, 300))
        val divided = draft(rectangle(0, 0, 100, 100, corners(40, -10, 20, 120)))

        points[1].marksOff shouldContainExactly listOf(MarkOff(Mark.PLOT, NotCandidateCause.POINT_NOT_PLOT))
        points[4].marksOff shouldContainExactly listOf(MarkOff(Mark.OBSTACLE, NotCandidateCause.JOINED_NOT_OBSTACLE))
        divided[1].marksOff shouldContainExactly
            listOf(
                MarkOff(Mark.PLOT, NotCandidateCause.ONLY_LEFT_OUT),
                MarkOff(Mark.OBSTACLE, NotCandidateCause.ONLY_LEFT_OUT),
            )
        draft(field)[1].marksOff.shouldBeEmpty()
    }

    @Test
    fun `a line has a length until it is a plot, which has an area and a perimeter (Q64)`() {
        val fence = line(0 to 0, 100 to 0, 100 to 50, 0 to 50, 0 to 1)
        val draft = draft(fence, point(5, 5))
        val plot = draft.mark(1, Mark.PLOT)[1]

        draft[1].measuredLength.shouldNotBeNull().metres shouldBe (299.0 plusOrMinus 0.01)
        draft[1].measuredArea.shouldBeNull()
        draft[1].measuredPerimeter.shouldBeNull()
        plot.measuredLength.shouldBeNull()
        plot.measuredArea.shouldNotBeNull().squareMetres shouldBe (5_000.0 plusOrMinus 0.1)
        plot.measuredPerimeter.shouldNotBeNull().metres shouldBe (300.0 plusOrMinus 0.01)
        draft[2].measuredLength.shouldBeNull()
    }

    @Test
    fun `a boundary that is open or crosses itself has no area or perimeter until that is resolved`() {
        val open = AreaShape(Drawn.path(0 to 0, 200 to 0, 200 to 200, 0 to 200, 0 to 150))
        val draft = draft(open)
        val closed = draft.resolve(1, Resolution.CloseWithStraightLine, null, now)

        draft[1].measuredArea.shouldBeNull()
        draft[1].measuredPerimeter.shouldBeNull()
        closed[1].measuredPerimeter.shouldNotBeNull().metres shouldBe (800.0 plusOrMinus 0.01)
    }

    @Test
    fun `the form of a shape says which obstacles it can be, and which facts each then takes`() {
        val height = listOf(ObstacleFact.HEIGHT)
        val line = listOf(ObstacleFact.LINE_VOLTAGE, ObstacleFact.LINE_CURRENT)
        val width = listOf(ObstacleFact.WIDTH)
        val points = draft(point(0, 0), point(300, 0), point(300, 300))

        points[1].factsTaken.associate { it.kind to it.facts } shouldBe
            mapOf(
                ObstacleKind.TREE to height + ObstacleFact.CANOPY_WIDTH,
                ObstacleKind.BUILDING to emptyList(),
                ObstacleKind.OTHER to emptyList(),
            )
        draft(road)[1].factsTaken.associate { it.kind to it.facts } shouldBe
            mapOf(
                ObstacleKind.BUILDING to emptyList(),
                ObstacleKind.WATER_BODY to emptyList(),
                ObstacleKind.STREAM to width,
                ObstacleKind.CANAL to width,
                ObstacleKind.ROAD to width,
                ObstacleKind.TRANSMISSION_LINE to line,
                ObstacleKind.OTHER to emptyList(),
            )
        draft(field)[1].factsTaken.associate { it.kind to it.facts } shouldBe
            mapOf(
                ObstacleKind.TREE to height,
                ObstacleKind.BUILDING to height,
                ObstacleKind.WATER_BODY to emptyList(),
                ObstacleKind.STREAM to emptyList(),
                ObstacleKind.CANAL to emptyList(),
                ObstacleKind.ROAD to emptyList(),
                ObstacleKind.TRANSMISSION_LINE to line,
                ObstacleKind.OTHER to height,
            )
        // Joined points make a plot only.
        points[4].factsTaken.shouldBeEmpty()
    }

    @Test
    fun `only a point can be joined, and only in a draft that is still open`() {
        val draft = draft(field, road, point(5, 5))

        draft.shapes.filter(draft::canJoin).map { it.place } shouldContainExactly listOf(3)
        draft.discard(now).let { it.shapes.filter(it::canJoin) }.shouldBeEmpty()
    }

    @Test
    fun `fewer than 3 points open as a draft without a plot, and so do points beside another shape`() {
        draft(point(0, 0), point(10, 0)).shapes shouldHaveSize 2
        draft(point(0, 0), point(10, 0), point(10, 10), road).shapes shouldHaveSize 4
    }

    @Test
    fun `the user selects which points form a plot, also by the start of their name`() {
        val points = listOf(0 to 0, 50 to 0, 50 to 50, 0 to 50).map { (x, y) -> point(x, y) }
        val draft =
            draft(
                points.mapIndexed { i, point -> uploaded(point, "bw${i + 1}") } + uploaded(point(9, 9), "x1") +
                    uploaded(road, "bw road"),
            )

        val joined = draft.joinPoints(Selection.NameStart("bw"), names, null, now)

        joined[7].joinedFrom shouldContainExactly listOf(1, 2, 3, 4)
        joined[7].mark shouldBe Mark.PLOT
        joined.leftOut.map { it.place } shouldContainExactly listOf(5, 6)
        // Joining makes plots only.
        shouldThrow<ChangeRefused> { joined.mark(7, Mark.OBSTACLE) }
        shouldThrow<ChangeRefused> { draft.joinPoints(Selection.Places(1, 2), names, null, now) }
            .reason shouldBe Refusal.TOO_FEW_POINTS
    }

    @Test
    fun `changing an obstacle's type clears the facts that no longer apply`() {
        val marked = draft(road).mark(1, Mark.OBSTACLE)
        val canal = ObstacleDescription(ObstacleKind.CANAL, width = Length(8.0))
        val line = canal.copy(kind = ObstacleKind.TRANSMISSION_LINE, lineVoltage = Voltage(33_000.0))

        marked.describe(1, "Canal", canal, now)[1].width shouldBe Length(8.0)
        val asLine = marked.describe(1, "Line", line, now)[1]
        asLine.width.shouldBeNull()
        asLine.type.shouldNotBeNull().lineCurrent shouldBe LineCurrent.AC
        marked
            .describe(1, "Road", line.copy(kind = ObstacleKind.ROAD), now)[1]
            .type
            ?.lineVoltage
            .shouldBeNull()
    }

    @Test
    fun `a new type starts with its own facts, unless the user gives them (Q79, Q93, Q95, A99)`() {
        val marked = draft(point(0, 0), field).mark(1, Mark.OBSTACLE).mark(2, Mark.OBSTACLE)
        val tree = ObstacleType.of(ObstacleKind.TREE)

        fun described(
            place: Int,
            obstacle: ObstacleDescription,
        ) = marked.describe(place, "Thing", obstacle, now)[place].draftFacts

        described(1, ObstacleDescription(ObstacleKind.TREE)) shouldBe
            DraftFacts(tree, Length(10.0), canopyWidth = Length(5.0))
        described(2, ObstacleDescription(ObstacleKind.TREE)) shouldBe DraftFacts(tree, Length(10.0))
        described(1, ObstacleDescription(ObstacleKind.TREE, height = Length(4.0), canopyWidth = Length(3.0))) shouldBe
            DraftFacts(tree, Length(4.0), canopyWidth = Length(3.0))
        described(2, ObstacleDescription(ObstacleKind.BUILDING)).height shouldBe Length(0.0)
        described(1, ObstacleDescription(ObstacleKind.BUILDING, height = Length(9.0))).height.shouldBeNull()
    }

    @Test
    fun `a height and a canopy width always have a value, so with the same type they cannot be left out`() {
        val tree = ObstacleDescription(ObstacleKind.TREE)
        val marked = draft(point(0, 0)).mark(1, Mark.OBSTACLE).describe(1, "Tree", tree, now)

        shouldThrow<InvalidInput> { marked.describe(1, "Tree", tree, now) }
            .violations
            .map { it.field to it.code } shouldContainExactlyInAnyOrder
            listOf("obstacle.height", "obstacle.canopyWidth").map { it to ViolationCode.REQUIRED }
    }

    @Test
    fun `a type that the shape cannot be is refused, and passed over when others can be it (A71, A102)`() {
        val marked = draft(point(0, 0), road).mark(1, Mark.OBSTACLE).mark(2, Mark.OBSTACLE)
        val both = Selection.Places(1, 2)

        shouldThrow<ChangeRefused> { marked.describe(1, "Road", ObstacleDescription(ObstacleKind.ROAD), now) }
            .reason shouldBe Refusal.CANNOT_BE_THAT
        shouldThrow<ChangeRefused> { marked.describe(2, "Tree", ObstacleDescription(ObstacleKind.TREE), now) }
            .reason shouldBe Refusal.CANNOT_BE_THAT
        marked
            .mark(
                both,
                Mark.OBSTACLE,
                names,
                now,
                ObstacleKind.ROAD,
            ).shapes
            .map { it.type?.kind } shouldContainExactly
            listOf(null, ObstacleKind.ROAD)
        marked.passedOver(both, Mark.OBSTACLE, ObstacleKind.ROAD) shouldContainExactly
            listOf(PassedOver(NotCandidateCause.NOT_THAT_TYPE, 1))
        shouldThrow<ChangeRefused> { marked.mark(Selection.Places(1), Mark.OBSTACLE, names, now, ObstacleKind.ROAD) }
            .reason shouldBe Refusal.CANNOT_BE_THAT
    }

    @Test
    fun `a new type in a mark starts with its own facts, and keeps none of the old ones (A99)`() {
        val tree = ObstacleDescription(ObstacleKind.TREE, height = Length(9.0))
        val marked = draft(field).mark(1, Mark.OBSTACLE).describe(1, "Tree", tree, now)

        fun markedAs(kind: ObstacleKind) = marked.mark(Selection.Places(1), Mark.OBSTACLE, names, now, kind)[1]

        markedAs(ObstacleKind.TREE).height shouldBe Length(9.0)
        markedAs(ObstacleKind.BUILDING).height shouldBe Length(0.0)
        markedAs(ObstacleKind.WATER_BODY).height.shouldBeNull()
    }

    @Test
    fun `a height below 0, and a width, canopy width or voltage of 0, are refused together`() {
        val marked = draft(road).mark(1, Mark.OBSTACLE)
        val wrong = ObstacleDescription(ObstacleKind.ROAD, Voltage(0.0), null, Length(-1.0), Length(0.0), Length(0.0))

        shouldThrow<InvalidInput> { marked.describe(1, "Road", wrong, now) }
            .violations
            .map { it.field } shouldContainExactlyInAnyOrder
            listOf("obstacle.height", "obstacle.width", "obstacle.canopyWidth", "obstacle.lineVoltage")
    }

    @Test
    fun `only an obstacle has a type`() {
        shouldThrow<ChangeRefused> {
            draft(field).mark(1, Mark.PLOT).describe(1, "Field", ObstacleDescription(ObstacleKind.TREE), now)
        }.reason shouldBe Refusal.NOT_AN_OBSTACLE
    }

    @Test
    fun `a refused confirmation lists every reason`() {
        val open = line(0 to 0, 200 to 0, 200 to 200, 0 to 200, 0 to 150)
        val draft = draft(open, road).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE)

        problemsOf(draft) shouldContainExactlyInAnyOrder
            listOf(
                Problem(ProblemKind.OPEN_DEFECT, 1),
                Problem(ProblemKind.NO_TYPE, 2),
            )
        problemsOf(draft.mark(1, Mark.LEFT_OUT).mark(2, Mark.LEFT_OUT)) shouldContainExactly
            listOf(Problem(ProblemKind.NO_PLOT))
    }

    @Test
    fun `readiness names the blockers that a confirmation refuses with, before anyone confirms`() {
        val open = line(0 to 0, 200 to 0, 200 to 200, 0 to 200, 0 to 150)
        val draft = draft(open, road).mark(1, Mark.PLOT).mark(2, Mark.OBSTACLE)

        draft.readiness(null, null, rules).blockers shouldContainExactlyInAnyOrder problemsOf(draft)
        draft.readiness(1, null, rules).blockers shouldContain Problem(ProblemKind.OUT_OF_DATE)
    }

    @Test
    fun `the shapes behind a blocker or a notice are the shapes it is about, and both together narrow them`() {
        val draft =
            draft(field, road, road, point(900, 5))
                .mark(1, Mark.PLOT)
                .mark(Selection.Places(2, 3), Mark.OBSTACLE, names, now)
        val drawn =
            draft
                .describe(2, "Road", ObstacleDescription(ObstacleKind.ROAD), now)
                .readiness(null, null, rules)

        drawn.shapesWith(ProblemKind.NO_TYPE, null) shouldContainExactly setOf(3)
        drawn.shapesWith(null, NoticeKind.UNMARKED) shouldContainExactly setOf(4)
        drawn.shapesWith(ProblemKind.NO_TYPE, NoticeKind.UNMARKED).shouldBeEmpty()
        drawn.shapesWith(ProblemKind.NO_PLOT, null).shouldBeEmpty()
    }

    @Test
    fun `shapes not marked, a joined plot not accepted and lines to check are notices, and stop nothing`() {
        val corners = listOf(point(0, 0), point(300, 0), point(300, 300), point(0, 300))
        val points = draft(*corners.toTypedArray())
        val joined = points.readiness(null, null, rules)

        joined.blockers shouldContainExactly listOf(Problem(ProblemKind.NO_PLOT))
        joined.notices shouldContainExactly
            (1..4).map { Notice(NoticeKind.UNMARKED, it) } + Notice(NoticeKind.JOINED_PLOT, 5)

        val power = line(0 to 50, 10 to 50)
        val draft =
            draft(field, road, power)
                .mark(1, Mark.PLOT)
                .mark(3, Mark.OBSTACLE)
                .describe(3, "Line", ObstacleDescription(ObstacleKind.TRANSMISSION_LINE), now)
        val ready = draft.readiness(null, null, rules)

        ready.blockers.shouldBeEmpty()
        ready.notices shouldContainExactly
            listOf(Notice(NoticeKind.UNMARKED, 2), Notice(NoticeKind.LINE_TO_CHECK, 3))
        draft.confirm(null, now).land.obstacles shouldHaveSize 1
    }

    @Test
    fun `confirming gives the marked shapes to the site and leaves the others out`() {
        val draft =
            draft(field, road, point(5, 5))
                .mark(1, Mark.PLOT)
                .mark(2, Mark.OBSTACLE)
                .describe(2, "Road", ObstacleDescription(ObstacleKind.ROAD), now)

        val (confirmed, land) = draft.confirm(null, now)

        draft.leftOut.map { it.place } shouldContainExactly listOf(3)
        confirmed.state shouldBe ImportState.CONFIRMED
        land.plots shouldContainExactly listOf(ConfirmedPlot(null, "Shape 1", field))
        land.obstacles shouldContainExactly
            listOf(ConfirmedObstacle(null, "Road", road, Drawn.facts(ObstacleKind.ROAD, road)))
        land.source shouldBe Drawn.source
    }

    @Test
    fun `a confirmed or discarded draft does not change`() {
        val ready = draft(field).mark(1, Mark.PLOT)

        for (closed in listOf(ready.confirm(null, now).import, ready.discard(now))) {
            shouldThrow<ImportClosed> { closed.mark(1, Mark.LEFT_OUT) }
            shouldThrow<ImportClosed> { closed.confirm(null, now) }
            shouldThrow<ImportClosed> { closed.discard(now) }
        }
    }

    @Test
    fun `overlapping plots are shown, and do not stop the confirmation`() {
        val draft = draft(field, rectangle(90, 0, 100, 100), rectangle(190, 0, 50, 50))
        val marked = draft.mark(Selection.Places(1, 2, 3), Mark.PLOT, names, now)

        val overlap = marked.overlaps().single()
        overlap.places shouldContainExactly listOf(1, 2)
        overlap.area.squareMetres shouldBe (1_000.0 plusOrMinus 1.0)
        marked.confirm(null, now).land.plots shouldHaveSize 3
    }
}
