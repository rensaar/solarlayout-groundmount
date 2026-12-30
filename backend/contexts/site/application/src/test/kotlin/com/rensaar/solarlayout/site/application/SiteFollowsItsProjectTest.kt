package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.FakeStorage
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.DefectKind
import com.rensaar.solarlayout.site.domain.GivenSetback
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.ShapeDescription
import com.rensaar.solarlayout.site.domain.TickedPlots
import com.rensaar.solarlayout.site.domain.TimeZones
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.withClue
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import java.nio.file.FileSystems
import java.nio.file.Path
import java.time.ZoneId
import kotlin.io.path.isDirectory
import kotlin.io.path.name
import kotlin.io.path.walk

/**
 * A site follows its project (A76): it can be read and not changed while the
 * project is archived, and it is not found once the project is deleted. The
 * table holds every operation of Site; a new one that is not in it fails.
 */
class SiteFollowsItsProjectTest {
    private val storage = FakeStorage()
    private val imports = FakeSiteImports()
    private val sites = FakeSites()
    private val ports = FakePorts(tickingClock())
    private val events = ports.events.recorded
    private val project = ProjectId.next(ids)
    private var standing = ProjectStanding.CHANGEABLE
    private val site =
        SiteUseCases(
            SiteStores(imports, sites, sites, fakeSetbacks, fakeWordList, fakeAreaLimit),
            LandFiles(storage, FakeLandFileReader()),
            { _, _ -> standing },
            SiteRules(DefaultNames { mark, _, number -> "$mark $number" }, TimeZones { ZoneId.of("Asia/Kolkata") }),
            ports.common,
        )
    private val member =
        actor(permissions = setOf(Permission.SITE_READ, Permission.SITE_MANAGE)).also {
            imports.tenant = it.tenantId
            sites.tenant = it.tenantId
        }

    private val start = StartImportFromFile.Command(project, upload(), "land.kml")

    // A site at revision 1, and a draft of its next revision.
    private val first = site.startImport(member, start).import
    private val marked = site.mark(member, MarkShapes.Command(first.ref(), Selection.Places(1), Mark.PLOT)).import
    private val confirmed = site.confirm(member, marked.ref()).site
    private val plot =
        sites.revisions
            .single()
            .plots
            .single()
            .id
    private val started = site.startImport(member, start).import
    private val both = site.mark(member, MarkShapes.Command(started.ref(), Selection.Places(2), Mark.PLOT)).import
    private val draft = site.keepSharedLand(member, KeepSharedLand.Command(both.ref(), 1, 2)).import

    private val reads =
        listOf(
            operation(site.listImports, ListSiteImports.Query(project, PageRequest(null, 10))),
            operation(site.getImport, draft.id),
            operation(site.getGeometry, draft.id),
            operation(site.getFacts, draft.id),
            operation(site.listChanges, draft.id),
            operation(site.listCandidates, ListMatchCandidates.Query(draft.id, plot)),
            operation(site.listOutlines, draft.id),
            operation(site.getSuggestion, draft.id),
            operation(site.listInMapArea, ListShapesInMapArea.Query(draft.id, EVERYWHERE)),
            operation(site.checkLand, CheckLand.Query(draft.id, TickedPlots(places = setOf(1)))),
            operation(site.getDraftPreview, draft.id),
            operation(site.getOverlapAnswers, GetOverlapAnswers.Query(draft.id, 1, 2)),
            operation(site.getSite, project),
            operation(site.listRevisions, confirmed.id),
            operation(site.getRevision, GetSiteRevision.Query(confirmed.id, 1)),
            operation(site.getPreview, GetBuildableAreaPreview.Query(confirmed.id, 1)),
            operation(site.getOriginalFile, GetOriginalFile.Query(confirmed.id, 1)),
        )

    private val changes =
        listOf(
            operation(site.startImport, start),
            operation(site.startEdit, project),
            operation(site.mark, MarkShapes.Command(draft.ref(), Selection.Places(1), Mark.PLOT)),
            operation(site.acceptOutlines, AcceptOutlines.Command(draft.ref(), TickedPlots(setOf(1)))),
            operation(site.acceptObstacles, AcceptObstacles.Command(draft.ref(), emptySet())),
            operation(site.joinPoints, JoinPoints.Command(draft.ref(), Selection.Places(1))),
            operation(site.joinPlots, JoinPlots.Command(draft.ref(), 1, 2)),
            operation(site.keepSharedLand, KeepSharedLand.Command(draft.ref(), 1, 2)),
            operation(site.resolve, ResolveDefect.Command(draft.ref(), 1, Resolution.CloseWithStraightLine)),
            operation(site.undoRepair, UndoRepair.Command(draft.ref(), 1, DefectKind.GAP)),
            operation(site.describe, DescribeShape.Command(draft.ref(), 1, ShapeDescription("P2"))),
            operation(site.givePlotSetback, GivePlotSetback.Command(draft.ref(), GivenSetback(null))),
            operation(site.confirmMatch, ConfirmMatch.Command(draft.ref(), 1, plot)),
            operation(site.markAsNew, MarkAsNew.Command(draft.ref(), 1)),
            operation(site.addObstacle, AddObstacle.Command(draft.ref(), ObstacleKind.TREE, TREE)),
            operation(site.redrawObstacle, RedrawObstacle.Command(draft.ref(), 1, TREE)),
            operation(site.removeObstacle, RemoveObstacle.Command(draft.ref(), 1)),
            operation(site.bringBackObstacle, BringBackObstacle.Command(draft.ref(), 1)),
            operation(site.undo, draft.ref()),
            operation(site.redo, draft.ref()),
            operation(site.checkObstacles, draft.ref()),
            operation(site.discard, draft.ref()),
            operation(site.confirm, draft.ref()),
            operation(site.remove, RemoveSite.Command(confirmed.id, confirmed.version, draft.id)),
        )

    @Test
    fun `an archived project's site is only read, and a deleted project's is not found`() {
        val listed = (reads + changes).map { it.name } + NAME_NO_PROJECT
        operationsOfSite() shouldContainExactlyInAnyOrder listed
        val stored = imports.rows[draft.id]
        events.clear()

        standing = ProjectStanding.READ_ONLY
        for (read in reads) withClue(read.name) { read.run() }
        for (change in changes) withClue(change.name) { shouldThrow<ProjectReadOnly> { change.run() } }

        standing = ProjectStanding.NOT_FOUND
        for (operation in reads + changes) withClue(operation.name) { shouldThrow<NotFound> { operation.run() } }

        imports.rows[draft.id] shouldBe stored
        events.shouldBeEmpty()
    }

    /** Every use case in Site's application layer, wherever it is wired. */
    private fun operationsOfSite(): List<String> {
        val location =
            Path.of(
                SiteUseCases::class.java.protectionDomain.codeSource.location
                    .toURI(),
            )
        // Gradle gives this test the module's jar; an IDE, its folder of classes.
        val root = if (location.isDirectory()) location else FileSystems.newFileSystem(location).getPath("/")
        return root
            .walk()
            .filter { it.name.endsWith(".class") }
            .map { "${root.relativize(it)}".removeSuffix(".class").replace('/', '.') }
            .filter { it.startsWith(SiteUseCases::class.java.packageName) }
            .map { Class.forName(it) }
            .filter { UseCase::class.java.isAssignableFrom(it) && it != SiteOperation::class.java }
            .map { it.simpleName }
            .toList()
    }

    private class Operation(
        val name: String,
        val run: () -> Unit,
    )

    private fun <C> operation(
        operation: SiteOperation<C, *>,
        command: C,
    ) = Operation(operation::class.simpleName!!) { operation(member, command) }

    private fun upload(): String =
        "tenants/${member.tenantId}/sites/1/land.kml".also {
            storage.put(it, LAND.toByteArray())
        }

    private companion object {
        /** 2 areas that overlap. */
        val LAND =
            """
            area P1 75,25 75.004,25 75.004,25.003 75,25
            area P2 75.003,25 75.007,25 75.007,25.003 75.003,25
            """.trimIndent()

        /**
         * An upload is for no project yet: the import that names it is refused
         * instead. The obstacle types are the same for every project.
         */
        val NAME_NO_PROJECT =
            listOf(
                StartLandFileUpload::class,
                GetLandFileLimits::class,
                ListObstacleTypes::class,
                CheckDrawnShape::class,
            ).map { it.simpleName!! }
        val TREE = PointShape(Position(75.0, 25.0))
        val EVERYWHERE = Selection.MapArea(Position(-180.0, -90.0), Position(180.0, 90.0))
    }
}
