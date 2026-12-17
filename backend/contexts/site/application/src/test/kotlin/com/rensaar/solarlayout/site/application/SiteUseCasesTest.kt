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
import com.rensaar.solarlayout.site.domain.ConfirmationRefused
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.NoUsableShape
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.ProjectHasSite
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.TimeZones
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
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
    private val site =
        SiteUseCases(
            SiteStores(imports, sites, sites, fakeSetbacks),
            LandFiles(storage, FakeLandFileReader()),
            { _, id -> id == project },
            SiteRules(DefaultNames { mark, number -> "$mark $number" }, TimeZones { ZoneId.of("Asia/Kolkata") }),
            ports.common,
        )
    private val startUpload = StartLandFileUpload(storage, ports.common)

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
    fun `an upload is for the tenant's own part of storage, up to 25 MB`() {
        startUpload(member, StartLandFileUpload.Command("land.kmz", MAX_LAND_FILE_BYTES)).key.value shouldStartWith
            "tenants/${member.tenantId}/sites/"
        shouldThrow<InvalidInput> {
            startUpload(member, StartLandFileUpload.Command("land.kmz", MAX_LAND_FILE_BYTES + 1))
        }.violations.single().limit shouldBe MAX_LAND_FILE_BYTES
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
    fun `a line with an unknown voltage shows in the review, and in the confirmed revision`() {
        val draft = markedDraft()
        val lineIsUnknown = DescribeShape.Command(draft.ref(), 2, "TL", line())

        val described = site.describe(member, lineIsUnknown)

        described.linesToCheck shouldBe setOf(2)
        site.listShapes(member, ListDraftShapes.Query(draft.id, after = 1, limit = 10)).apply {
            page.items.map { it.place } shouldContainExactly listOf(2)
            linesToCheck shouldBe setOf(2)
        }
        val confirmed = site.confirm(member, described.import.ref())
        val revision = site.getRevision(member, GetSiteRevision.Query(confirmed.site.id, 1))
        revision.linesToCheck shouldBe
            setOf(
                revision.revision.obstacles
                    .single()
                    .id,
            )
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
        val again = start(upload(PLOT_AND_LINE)).import
        val second = site.confirm(member, again.ref())

        second.site.id shouldBe first.id
        second.current.number shouldBe 2
        sites.revisions.first() shouldBe before
        site
            .listRevisions(
                member,
                ListSiteRevisions.Query(first.id, null, 10),
            ).items
            .map { it.number } shouldContainExactly
            listOf(2, 1)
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
            listOf(ProblemKind.NO_TYPE, ProblemKind.NO_HEIGHT, ProblemKind.NO_PLOT)
        imports.rows[draft.id] shouldBe marked
        sites.rows.shouldBeEmpty()
        events.shouldBeEmpty()
    }

    @Test
    fun `a project that gets a site at the same moment keeps that 1`() {
        val draft = readyDraft()
        site.confirm(member, readyDraft().ref())
        // The confirmation read the project's site before the other request added it.
        val late = ConfirmSiteImport(late(), SiteRules({ _, _ -> "" }, { ZoneId.of("UTC") }), ports.common)

        shouldThrow<ProjectHasSite> { late(member, draft.ref()) }
        sites.rows.size shouldBe 1
    }

    @Test
    fun `a discarded import can be read`() {
        val draft = start(upload(PLOT_AND_LINE)).import

        site.discard(member, draft.ref()).import.state shouldBe ImportState.DISCARDED

        site.getImport(member, draft.id).import.state shouldBe ImportState.DISCARDED
        events.last().action shouldBe "site-import.discarded"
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
        shouldThrow<AccessDenied> { site.discard(reader, draft.ref()) }
        shouldThrow<AccessDenied> { startUpload(reader, StartLandFileUpload.Command("land.kml", 1)) }
        shouldThrow<AccessDenied> { site.getImport(nobody, draft.id) }
        shouldThrow<AccessDenied> { site.getSite(nobody, project) }
        events.shouldBeEmpty()
    }

    private fun late() =
        SiteStores(
            imports,
            object : SiteRepository by sites {
                override fun ofProject(projectId: ProjectId) = null
            },
            sites,
            fakeSetbacks,
        )

    private fun line() = ObstacleDescription(ObstacleKind.TRANSMISSION_LINE, height = Length(25.0))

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

    private fun readyDraft() = site.describe(member, DescribeShape.Command(markedDraft().ref(), 2, "TL", line())).import

    private companion object {
        const val PLOT_AND_LINE = "area P1 75,25 75.004,25 75.004,25.003 75,25\nline TL 74.99,25.001 75.01,25.001"
    }
}
