package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.AccessDenied
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.FakeStorage
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.BuildableAreaPreview
import com.rensaar.solarlayout.site.domain.ChangeInProgress
import com.rensaar.solarlayout.site.domain.ChangeKind
import com.rensaar.solarlayout.site.domain.ConfirmationRefused
import com.rensaar.solarlayout.site.domain.ConfirmedLand
import com.rensaar.solarlayout.site.domain.ConfirmedPlot
import com.rensaar.solarlayout.site.domain.Correction
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.DraftNotNamed
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.MarkOffCause
import com.rensaar.solarlayout.site.domain.NewSites
import com.rensaar.solarlayout.site.domain.NoUsableShape
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PassedOver
import com.rensaar.solarlayout.site.domain.PlotId
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.ProjectHasSite
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.ShapeDescription
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.TickedPlots
import com.rensaar.solarlayout.site.domain.TimeZones
import com.rensaar.solarlayout.site.domain.VoltageToCheck
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContain
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.doubles.plusOrMinus
import io.kotest.matchers.maps.shouldBeEmpty
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldStartWith
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.time.ZoneId

class SiteUseCasesTest {
    private val storage = FakeStorage()
    private val imports = FakeSiteImports()
    private val sites = FakeSites()
    private val ports = FakePorts(tickingClock())
    private val events = ports.events.recorded
    private val project = ProjectId.next(ids)
    private val projects =
        Projects { _, id -> if (id == project) ProjectStanding.CHANGEABLE else ProjectStanding.NOT_FOUND }
    private val site =
        SiteUseCases(
            SiteStores(imports, sites, sites, fakeSetbacks, fakeWordList, fakeAreaLimit),
            LandFiles(storage, FakeLandFileReader()),
            projects,
            SiteRules(DefaultNames { mark, _, number -> "$mark $number" }, TimeZones { ZoneId.of("Asia/Kolkata") }),
            ports.common,
        )
    private val limit = LandFileLimit(1_000)
    private val startUpload = StartLandFileUpload(storage, ports.common, limit)
    private val getLimits = GetLandFileLimits(limit)

    private val member =
        actor(permissions = setOf(Permission.SITE_READ, Permission.SITE_MANAGE)).also {
            imports.tenant = it.tenantId
            sites.tenant = it.tenantId
        }

    @Test
    fun `an uploaded file becomes a draft that records where it came from`() {
        val key = upload(PLOT_AND_LINE)

        val started =
            site.startImport(
                member,
                StartImportFromFile.Command(
                    project,
                    key,
                    "land.kml",
                    accuracy = Length(0.5),
                    surveyDate = LocalDate.parse("2026-11-30"),
                ),
            )

        val source = started.import.source
        source.addedBy shouldBe member.userId
        source.accuracy shouldBe Length(0.5)
        source.surveyDate shouldBe LocalDate.parse("2026-11-30")
        source.coordinateSystem shouldBe "WGS 84"
        source.file?.name shouldBe "land.kml"
        source.file?.sizeInBytes shouldBe PLOT_AND_LINE.length
        source.file?.type shouldBe "kml"
        imports.rows[started.import.id] shouldBe started.import
        events.single().action shouldBe "site-import.started"
    }

    @Test
    fun `an import reads only the tenant's own uploads`() {
        val elsewhere = "tenants/${actor().tenantId}/sites/1/land.kml"
        storage.put(elsewhere, PLOT_AND_LINE.toByteArray())

        shouldThrow<UnreadableLandFile.NotFound> { start(elsewhere) }
        shouldThrow<UnreadableLandFile.NotFound> { start("tenants/${member.tenantId}/sites/1/missing.kml") }
        // A file of another context is not a land file.
        shouldThrow<UnreadableLandFile.NotFound> { start("tenants/${member.tenantId}/equipment/1/a.PAN") }
        imports.rows.shouldBeEmpty()
    }

    @Test
    fun `a file without a shape, or that cannot be read, makes no draft`() {
        shouldThrow<NoUsableShape> { start(upload("\n")) }
        shouldThrow<UnreadableLandFile.NotKml> { start(upload("circle a 75,25")) }
        imports.rows.shouldBeEmpty()
        events.shouldBeEmpty()
    }

    @Test
    fun `an import for a project that does not exist is not found`() {
        val command = StartImportFromFile.Command(ProjectId.next(ids), upload(PLOT_AND_LINE), "land.kml")

        shouldThrow<NotFound> { site.startImport(member, command) }
        shouldThrow<NotFound> {
            site.listImports(
                member,
                ListSiteImports.Query(command.projectId, PageRequest(null, 10)),
            )
        }
    }

    @Test
    fun `an accuracy of 0 or less is refused`() {
        val command = StartImportFromFile.Command(project, upload(PLOT_AND_LINE), "land.kml", accuracy = Length(0.0))

        shouldThrow<InvalidInput> { site.startImport(member, command) }.violations.single().field shouldBe "accuracy"
    }

    @Test
    fun `an upload is for the tenant's own part of storage, up to the land file limit`() {
        startUpload(member, StartLandFileUpload.Command("land.kmz", 1_000)).key.value shouldStartWith
            "tenants/${member.tenantId}/sites/"
        shouldThrow<InvalidInput> {
            startUpload(member, StartLandFileUpload.Command("land.kmz", 1_001))
        }.violations.single().limit shouldBe 1_000
    }

    @Test
    fun `the land file limit is read by those who may upload`() {
        getLimits(member, Unit) shouldBe limit

        val reader = actor(permissions = setOf(Permission.SITE_READ), tenantId = member.tenantId)
        shouldThrow<AccessDenied> { getLimits(reader, Unit) }
    }

    @Test
    fun `a change is made from the version the user last read, is stored, and is audited`() {
        val draft = start(upload(PLOT_AND_LINE)).import

        val marked = site.mark(member, MarkShapes.Command(draft.ref(), Selection.Places(1), Mark.PLOT))

        marked.import.version shouldBe 1
        imports.rows[draft.id] shouldBe marked.import
        events.last().apply {
            action shouldBe "site-import.shapes-marked"
            actorId shouldBe member.userId
            target.id shouldBe draft.id.toString()
        }
        shouldThrow<StaleVersion> {
            site.mark(member, MarkShapes.Command(draft.ref(), Selection.Places(1), Mark.LEFT_OUT))
        }
        imports.rows[draft.id] shouldBe marked.import
    }

    @Test
    fun `marking says how many shapes of the selection it passed over, and why`() {
        val draft = start(upload("$PLOT_AND_LINE\npoint P 75,25.1")).import

        val marked = site.mark(member, MarkShapes.Command(draft.ref(), Selection.Places(1, 3), Mark.PLOT))

        marked.passedOver shouldContainExactly listOf(PassedOver(MarkOffCause.POINT_NOT_PLOT, 1))
    }

    @Test
    fun `an accepted outline is marked as such in the list of outlines`() {
        val draft = start(upload(PLOT_AND_POND)).import
        site.listOutlines(member, draft.id).items.map { it.number to it.isAccepted } shouldContainExactly
            listOf(1 to false)

        site.acceptOutlines(member, AcceptOutlines.Command(draft.ref(), TickedPlots(setOf(1))))

        site.listOutlines(member, draft.id).items.map { it.number to it.isAccepted } shouldContainExactly
            listOf(1 to true)
        events.last().action shouldBe "site-import.outlines-accepted"
    }

    @Test
    fun `the shapes in a map area are those that a change of the same area takes`() {
        val draft = start(upload(PLOT_AND_LINE)).import
        val area = Selection.MapArea(Position(74.999, 24.999), Position(75.005, 25.004))

        val places = site.listInMapArea(member, ListShapesInMapArea.Query(draft.id, area))

        places shouldContainExactly listOf(1)
        val changed = site.mark(member, MarkShapes.Command(draft.ref(), area, Mark.LEFT_OUT)).import
        changed.shapes.filter { it.mark == Mark.LEFT_OUT }.map { it.place } shouldBe places
    }

    @Test
    fun `a line with an unknown voltage shows in the review, and in the confirmed revision`() {
        val draft = markedDraft()
        val lineIsUnknown = DescribeShape.Command(draft.ref(), 2, ShapeDescription("TL", line()))

        val described = site.describe(member, lineIsUnknown)

        described.linesToCheck shouldBe setOf(2)
        site.getFacts(member, draft.id).facts.voltagesToCheck shouldBe mapOf(2 to VoltageToCheck.NOT_KNOWN)
        val confirmed = site.confirm(member, described.import.ref())
        val revision = site.getRevision(member, GetSiteRevision.Query(confirmed.site.id, 1))
        val line = revision.revision.obstacles.single()
        revision.voltagesToCheck shouldBe mapOf(line.id to VoltageToCheck.NOT_KNOWN)
    }

    @Test
    fun `confirming makes the site at revision 1, and closes the import`() {
        val described = readyDraft()

        val confirmed = site.confirm(member, described.ref())

        confirmed.site.projectId shouldBe project
        confirmed.current.number shouldBe 1
        confirmed.current.timeZone shouldBe ZoneId.of("Asia/Kolkata")
        imports.rows.getValue(described.id).state shouldBe ImportState.CONFIRMED
        site.getSite(member, project) shouldBe confirmed
        events.last().apply {
            action shouldBe "site-import.confirmed"
            details shouldBe mapOf("siteId" to confirmed.site.id.toString(), "revision" to "1")
        }
    }

    @Test
    fun `confirming an import for a project with a site makes its next revision`() {
        val first = site.confirm(member, readyDraft().ref()).site
        val before = sites.revisions.single()

        // The same file again: the plot and the line match by themselves.
        val again = start(upload(PLOT_AND_LINE))
        val second = site.confirm(member, again.import.ref())

        second.site.id shouldBe first.id
        second.current.number shouldBe 2
        sites.revisions.first() shouldBe before
        site.listRevisions(member, first.id).map { it.number } shouldContainExactly listOf(2, 1)
    }

    @Test
    fun `a corrected plot keeps its ID in the next revision, and the user confirms no match`() {
        val plot = confirmedLand().plots.single()
        val draft = start(upload(CORRECTED_PLOT))
        draft.changes?.map { it.kind } shouldBe listOf(ChangeKind.CORRECTED, ChangeKind.REMOVED)

        val confirmed = site.confirm(member, draft.import.ref())

        val corrected = site.getRevision(member, GetSiteRevision.Query(confirmed.site.id, 2)).revision
        corrected.plots.single().id shouldBe plot.id
        corrected.plots.single().name shouldBe plot.name
        sites.revisions.first().plots shouldContainExactly listOf(plot)
    }

    @Test
    fun `a match and each shape to choose instead give how much of the plot they cover`() {
        val plot = confirmedLand().plots.single()
        val draft = start(upload(CORRECTED_PLOT)).import

        val facts = site.getFacts(member, draft.id).facts
        val candidates = site.listCandidates(member, ListMatchCandidates.Query(draft.id, plot.id))

        // The corrected triangle is 2 thirds of the plot's.
        facts.overlaps.keys shouldBe setOf(1)
        facts.overlaps.getValue(1) shouldBe (2.0 / 3 plusOrMinus 0.001)
        candidates.map { it.place to it.overlap } shouldContainExactly listOf(1 to facts.overlaps.getValue(1))
        shouldThrow<NotFound> { site.listCandidates(member, ListMatchCandidates.Query(draft.id, PlotId.next(ids))) }
    }

    @Test
    fun `a match with a line and each line to choose instead give how far they lie`() {
        val line = confirmedLand().obstacles.single()
        val draft = start(upload("line TL 74.99,25.00102 75.01,25.00102")).import

        val facts = site.getFacts(member, draft.id).facts
        val candidates = site.listCandidates(member, ListMatchCandidates.Query(draft.id, line.id))

        // 0.00002° of latitude is about 2.2 m.
        facts.distances.keys shouldBe setOf(1)
        facts.distances
            .getValue(1)
            .metres shouldBe (2.2 plusOrMinus 0.05)
        facts.overlaps.keys
            .shouldBeEmpty()
        candidates.map { it.place to it.distance } shouldContainExactly listOf(1 to facts.distances.getValue(1))
    }

    @Test
    fun `a match marked as new removes the old plot, and the added land follows in the changes`() {
        val land = confirmedLand()
        val (plot, line) = land.plots.single() to land.obstacles.single()
        val draft = start(upload(CORRECTED_PLOT)).import

        site.markAsNew(member, MarkAsNew.Command(draft.ref(), 1))

        val all = site.listChanges(member, draft.id)
        all.version shouldBe 1
        all.changes.map { it.kind to (it.place ?: it.id) } shouldContainExactly
            listOf(ChangeKind.REMOVED to plot.id, ChangeKind.REMOVED to line.id, ChangeKind.ADDED to 1)
        events.last().action shouldBe "site-import.marked-as-new"
    }

    @Test
    fun `an import for a project without a site adds what is marked`() {
        val draft = start(upload(PLOT_AND_LINE))

        draft.changes shouldBe null
        site.listChanges(member, draft.import.id).changes.shouldBeEmpty()
        site.mark(member, MarkShapes.Command(draft.import.ref(), Selection.Places(1), Mark.PLOT))
        site.listChanges(member, draft.import.id).changes.map { it.kind to it.place } shouldContainExactly
            listOf(ChangeKind.ADDED to 1)
        shouldThrow<NotFound> {
            site.listCandidates(member, ListMatchCandidates.Query(draft.import.id, PlotId.next(ids)))
        }
    }

    @Test
    fun `an edit without a file changes a fact and nothing else, and names the revision it came from`() {
        val before = confirmedLand()
        events.clear()

        val draft = site.startEdit(member, project)
        imports.rows[draft.import.id] shouldBe draft.import
        draft.linesToCheck shouldBe setOf(2)
        val known = line().copy(lineVoltage = Voltage(220_000.0))
        val described =
            site.describe(
                member,
                DescribeShape.Command(draft.import.ref(), 2, ShapeDescription("TL", known)),
            )
        val confirmed = site.confirm(member, described.import.ref())

        described.changes?.map { it.corrected } shouldBe listOf(emptySet(), setOf(Correction.FACTS))
        val after = site.getRevision(member, GetSiteRevision.Query(confirmed.site.id, 2))
        after.voltagesToCheck shouldBe emptyMap()
        after.revision.source.editedFrom shouldBe 1
        after.revision.source.addedBy shouldBe member.userId
        after.revision.plots shouldContainExactly before.plots
        after.revision.obstacles.map { it.id } shouldContainExactly before.obstacles.map { it.id }
        events.first().action shouldBe "site-import.started"
        // It came from no file of its own.
        shouldThrow<NotFound> { site.getOriginalFile(member, GetOriginalFile.Query(confirmed.site.id, 2)) }
    }

    @Test
    fun `an overlap that was saved is solved without a file, and the change says which plots it made different`() {
        site.confirm(member, readyDraft().ref())
        val source = sites.revisions.single().source
        val plots = listOf(0.0, 0.008).map { ConfirmedPlot(null, "P", squareFrom(75 + it)) }
        sites.rows.clear()
        sites.revisions.clear()
        val land = ConfirmedLand(plots, emptyList(), source)
        val saved =
            NewSites(ids) { ZoneId.of("Asia/Kolkata") }.add(member.tenantId, project, null, land, source.date)
        sites.add(saved, member.userId)
        val edit = site.startEdit(member, project).import

        shouldThrow<ConfirmationRefused> { site.confirm(member, edit.ref()) }
        val review = site.keepSharedLand(member, KeepSharedLand.Command(edit.ref(), 1, 2))
        val changed = checkNotNull(review.changedFacts)
        // The first plot has no blocker any more, and the second one has less land.
        changed.shapes.map { it.place to (it.keptLand != null) } shouldBe listOf(1 to false, 2 to true)
        changed.facts.blockers.shouldBeEmpty()

        val area = site.confirm(member, review.import.ref()).current.area
        area.squareMetres shouldBe (saved.revision.area.squareMetres plusOrMinus 1.0)
        sites.revisions.last().plotsShareLand shouldBe false
    }

    @Test
    fun `there is nothing to edit in a project without a site`() {
        shouldThrow<NotFound> { site.startEdit(member, project) }
        imports.rows.shouldBeEmpty()
    }

    @Test
    fun `a project with a change in progress takes no second draft, until the change is discarded`() {
        confirmedLand()
        val edit = site.startEdit(member, project).import
        events.clear()

        shouldThrow<ChangeInProgress> { start(upload(CORRECTED_PLOT)) }.importId shouldBe edit.id
        shouldThrow<ChangeInProgress> { site.startEdit(member, project) }.importId shouldBe edit.id
        events.shouldBeEmpty()

        site.discard(member, edit.ref())
        val import = start(upload(CORRECTED_PLOT)).import
        shouldThrow<ChangeInProgress> { site.startEdit(member, project) }.importId shouldBe import.id
    }

    @Test
    fun `a start that another request beats names the draft that came first`() {
        confirmedLand()
        val first = site.startEdit(member, project).import
        // The start read the project's change in progress before the other request stored it.
        val late =
            object : SiteImportRepository by imports {
                private var isRead = false

                override fun inProgress(projectId: ProjectId) =
                    if (isRead) imports.inProgress(projectId) else null.also { isRead = true }
            }
        val startEdit =
            StartImportFromCurrentRevision(
                gate(),
                SiteStores(late, sites, sites, fakeSetbacks, fakeWordList, fakeAreaLimit),
                SiteRules({ _, _, _ -> "" }, { ZoneId.of("UTC") }),
                ports.common,
            )

        shouldThrow<ChangeInProgress> { startEdit(member, project) }.importId shouldBe first.id
    }

    @Test
    fun `the preview is of 1 revision, with the lines whose voltage to check`() {
        val land = confirmedLand()

        val preview = site.getPreview(member, GetBuildableAreaPreview.Query(land.siteId, 1))

        preview.preview shouldBe BuildableAreaPreview.of(land, SetbackRules(fakeSetbacks.all()))
        preview.linesToCheck shouldBe setOf(land.obstacles.single().id)
        shouldThrow<NotFound> { site.getPreview(member, GetBuildableAreaPreview.Query(land.siteId, 2)) }
    }

    @Test
    fun `a refused confirmation lists every reason, and changes nothing`() {
        val draft = start(upload(PLOT_AND_LINE)).import
        val marked = site.mark(member, MarkShapes.Command(draft.ref(), Selection.Places(2), Mark.OBSTACLE)).import
        events.clear()

        shouldThrow<ConfirmationRefused> {
            site.confirm(
                member,
                marked.ref(),
            )
        }.problems.map { it.kind } shouldContainExactly
            listOf(ProblemKind.NO_TYPE, ProblemKind.NO_PLOT)
        imports.rows[draft.id] shouldBe marked
        sites.rows.shouldBeEmpty()
        events.shouldBeEmpty()
    }

    @Test
    fun `a project that gets a site at the same moment keeps that 1`() {
        val draft = readyDraft()
        site.confirm(member, draft.ref())
        imports.rows[draft.id] = draft
        // The confirmation read the draft and the project's site before the other request stored them.
        val late = ConfirmSiteImport(gate(), late(), SiteRules({ _, _, _ -> "" }, { ZoneId.of("UTC") }), ports.common)

        shouldThrow<ProjectHasSite> { late(member, draft.ref()) }
        sites.rows.size shouldBe 1
    }

    @Test
    fun `undo and redo work on the stored draft, and the events say what happened`() {
        val marked = markedDraft()

        val undone = site.undo(member, marked.ref()).import
        undone.shapes[1].mark shouldBe null
        site.redo(member, undone.ref()).import.shapes shouldBe marked.shapes

        events.takeLast(2).map { it.action } shouldBe
            listOf("site-import.change-undone", "site-import.change-redone")
    }

    @Test
    fun `a discarded import can be read`() {
        val draft = start(upload(PLOT_AND_LINE)).import

        site.discard(member, draft.ref()).import.state shouldBe ImportState.DISCARDED

        val discarded = site.getImport(member, draft.id)
        discarded.import.state shouldBe ImportState.DISCARDED
        events.last().action shouldBe "site-import.discarded"
    }

    @Test
    fun `a site is removed with its open draft, and the next import makes a new site at revision 1`() {
        val first = site.confirm(member, readyDraft().ref()).site
        val open = readyDraft()
        events.clear()
        val removal = RemoveSite.Command(first.id, first.version, open.id)

        shouldThrow<StaleVersion> { site.remove(member, removal.copy(version = first.version + 1)) }
        shouldThrow<DraftNotNamed> { site.remove(member, removal.copy(toldOf = null)) }
        imports.rows[open.id] shouldBe open
        events.shouldBeEmpty()

        site.remove(member, removal)

        events.map { it.action } shouldBe listOf("site-import.discarded", "site.removed")
        imports.rows.getValue(open.id).state shouldBe ImportState.DISCARDED
        shouldThrow<NotFound> { site.getSite(member, project) }
        shouldThrow<NotFound> { site.getRevision(member, GetSiteRevision.Query(first.id, 1)) }
        sites.revisions.map { it.siteId } shouldBe listOf(first.id)
        val next = site.confirm(member, readyDraft().ref()).site
        next.currentRevision shouldBe 1
        site.getSite(member, project).site.id shouldBe next.id
    }

    @Test
    fun `the original file of a revision downloads under its own name`() {
        val confirmed = site.confirm(member, readyDraft().ref())

        val download = site.getOriginalFile(member, GetOriginalFile.Query(confirmed.site.id, 1))

        download.fileName shouldBe "land.kml"
        storage.objects.keys.any { download.url.path == "/$it" } shouldBe true
        shouldThrow<NotFound> { site.getOriginalFile(member, GetOriginalFile.Query(confirmed.site.id, 2)) }
    }

    @Test
    fun `a project without a site has none to show`() {
        shouldThrow<NotFound> { site.getSite(member, project) }
    }

    @Test
    fun `reading needs 1 permission, and changing another`() {
        val draft = start(upload(PLOT_AND_LINE)).import
        val reader = actor(permissions = setOf(Permission.SITE_READ), tenantId = member.tenantId)
        val nobody = actor(tenantId = member.tenantId)
        events.clear()

        site.getImport(reader, draft.id).import shouldBe draft
        val change = MarkShapes.Command(draft.ref(), Selection.Places(1), Mark.PLOT)
        shouldThrow<AccessDenied> { site.mark(reader, change) }
        shouldThrow<AccessDenied> { site.confirm(reader, draft.ref()) }
        shouldThrow<AccessDenied> { site.startEdit(reader, project) }
        val plot = PlotId.next(ids)
        shouldThrow<AccessDenied> { site.confirmMatch(reader, ConfirmMatch.Command(draft.ref(), 1, plot)) }
        val tree = PointShape(Position(75.0, 25.0))
        shouldThrow<AccessDenied> {
            site.addObstacle(reader, AddObstacle.Command(draft.ref(), ObstacleKind.TREE, tree))
        }
        shouldThrow<AccessDenied> { site.redrawObstacle(reader, RedrawObstacle.Command(draft.ref(), 1, tree)) }
        shouldThrow<AccessDenied> { site.removeObstacle(reader, RemoveObstacle.Command(draft.ref(), 1)) }
        shouldThrow<AccessDenied> { site.bringBackObstacle(reader, BringBackObstacle.Command(draft.ref(), 1)) }
        shouldThrow<AccessDenied> { site.checkDrawnShape(reader, CheckDrawnShape.Query(ObstacleKind.TREE, tree)) }
        shouldThrow<AccessDenied> { site.listObstacleTypes(nobody, Unit) }
        shouldThrow<AccessDenied> { site.markAsNew(reader, MarkAsNew.Command(draft.ref(), 1)) }
        for (change in listOf(site.undo, site.redo, site.checkObstacles, site.discard)) {
            shouldThrow<AccessDenied> { change(reader, draft.ref()) }
        }
        shouldThrow<AccessDenied> {
            site.acceptOutlines(
                reader,
                AcceptOutlines.Command(draft.ref(), TickedPlots(setOf(1))),
            )
        }
        shouldThrow<AccessDenied> { site.acceptObstacles(reader, AcceptObstacles.Command(draft.ref(), emptySet())) }
        shouldThrow<AccessDenied> { startUpload(reader, StartLandFileUpload.Command("land.kml", 1)) }
        shouldThrow<AccessDenied> { site.getImport(nobody, draft.id) }
        shouldThrow<AccessDenied> { site.getSite(nobody, project) }
        shouldThrow<AccessDenied> { site.listOutlines(nobody, draft.id) }
        val everywhere = Selection.MapArea(Position(-180.0, -90.0), Position(180.0, 90.0))
        shouldThrow<AccessDenied> { site.listInMapArea(nobody, ListShapesInMapArea.Query(draft.id, everywhere)) }
        shouldThrow<AccessDenied> { site.checkLand(nobody, CheckLand.Query(draft.id, TickedPlots(places = setOf(1)))) }
        shouldThrow<AccessDenied> { site.listChanges(nobody, draft.id) }
        val candidates = ListMatchCandidates.Query(draft.id, PlotId.next(ids))
        shouldThrow<AccessDenied> { site.listCandidates(nobody, candidates) }
        shouldThrow<AccessDenied> { site.getSuggestion(nobody, draft.id) }
        shouldThrow<AccessDenied> { site.getDraftPreview(nobody, draft.id) }
        shouldThrow<AccessDenied> { site.getOverlapAnswers(nobody, GetOverlapAnswers.Query(draft.id, 1, 2)) }
        shouldThrow<AccessDenied> { site.getPreview(nobody, GetBuildableAreaPreview.Query(SiteId.next(ids), 1)) }
        events.shouldBeEmpty()
    }

    private fun gate() =
        ProjectGate(
            projects,
            SiteStores(imports, sites, sites, fakeSetbacks, fakeWordList, fakeAreaLimit),
            ports.common,
        )

    private fun late() =
        SiteStores(
            imports,
            object : SiteRepository by sites {
                override fun ofProject(projectId: ProjectId) = null
            },
            sites,
            fakeSetbacks,
            fakeWordList,
            fakeAreaLimit,
        )

    private fun line() = ObstacleDescription(ObstacleKind.TRANSMISSION_LINE)

    private fun upload(text: String): String =
        startUpload(member, StartLandFileUpload.Command("land.kml", 100)).key.value.also {
            storage.put(it, text.toByteArray())
        }

    private fun start(key: String) = site.startImport(member, StartImportFromFile.Command(project, key, "land.kml"))

    /** A draft with its area marked as a plot and its line as an obstacle without facts. */
    private fun markedDraft() =
        site
            .mark(member, MarkShapes.Command(start(upload(PLOT_AND_LINE)).import.ref(), Selection.Places(1), Mark.PLOT))
            .let { site.mark(member, MarkShapes.Command(it.import.ref(), Selection.Places(2), Mark.OBSTACLE)) }
            .import

    /** The land of revision 1, made from a plot and a line whose voltage is not known. */
    private fun confirmedLand(): SiteRevision {
        site.confirm(member, readyDraft().ref())
        return sites.revisions.single()
    }

    private fun readyDraft() =
        site.describe(member, DescribeShape.Command(markedDraft().ref(), 2, ShapeDescription("TL", line()))).import

    /** An area of 0.01° by 0.01° whose west edge is at this longitude. */
    private fun squareFrom(west: Double) =
        AreaShape(
            listOf(west to 25.0, west + 0.01 to 25.0, west + 0.01 to 25.01, west to 25.01, west to 25.0)
                .map { (longitude, latitude) -> Position(longitude, latitude) },
        )

    private companion object {
        const val CORRECTED_PLOT = "area Corrected 75,25 75.004,25 75.004,25.002 75,25"
        const val PLOT_AND_POND =
            "area P1 75,25 75.004,25 75.004,25.003 75,25.003 75,25\n" +
                "area Pond 75.001,25.001 75.002,25.001 75.002,25.002 75.001,25.001"
        const val PLOT_AND_LINE = "area P1 75,25 75.004,25 75.004,25.003 75,25\nline TL 74.99,25.001 75.01,25.001"
    }
}
