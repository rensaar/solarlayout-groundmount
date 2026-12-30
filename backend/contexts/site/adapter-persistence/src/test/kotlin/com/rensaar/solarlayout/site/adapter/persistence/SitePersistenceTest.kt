package com.rensaar.solarlayout.site.adapter.persistence

import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.persistence.CurrentTenant
import com.rensaar.solarlayout.persistence.SpringTransactions
import com.rensaar.solarlayout.persistence.TenantFilterConfiguration
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.application.SiteRevisionSummary
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.ConfirmedLand
import com.rensaar.solarlayout.site.domain.DefectKind
import com.rensaar.solarlayout.site.domain.Drawn
import com.rensaar.solarlayout.site.domain.GivenSetback
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.Mark
import com.rensaar.solarlayout.site.domain.NewImports
import com.rensaar.solarlayout.site.domain.NewSites
import com.rensaar.solarlayout.site.domain.NotShown
import com.rensaar.solarlayout.site.domain.NotShownKind
import com.rensaar.solarlayout.site.domain.ObstacleDescription
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ObstacleWordList
import com.rensaar.solarlayout.site.domain.ObstacleWords
import com.rensaar.solarlayout.site.domain.Origin
import com.rensaar.solarlayout.site.domain.OriginalFile
import com.rensaar.solarlayout.site.domain.OtherReason
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.ProjectToChange
import com.rensaar.solarlayout.site.domain.Resolution
import com.rensaar.solarlayout.site.domain.RevisedSite
import com.rensaar.solarlayout.site.domain.Selection
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Setbacks
import com.rensaar.solarlayout.site.domain.Shape
import com.rensaar.solarlayout.site.domain.SharedLandAnswer
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteSuggestions
import com.rensaar.solarlayout.site.domain.Source
import com.rensaar.solarlayout.site.domain.UploadedLand
import com.rensaar.solarlayout.site.domain.UploadedShape
import com.rensaar.solarlayout.site.domain.UserAction
import com.rensaar.solarlayout.site.domain.acceptObstacles
import com.rensaar.solarlayout.site.domain.acceptOutlines
import com.rensaar.solarlayout.site.domain.addObstacle
import com.rensaar.solarlayout.site.domain.canRedo
import com.rensaar.solarlayout.site.domain.checkObstacles
import com.rensaar.solarlayout.site.domain.confirm
import com.rensaar.solarlayout.site.domain.describe
import com.rensaar.solarlayout.site.domain.givePlotSetback
import com.rensaar.solarlayout.site.domain.joinPlots
import com.rensaar.solarlayout.site.domain.keepSharedLand
import com.rensaar.solarlayout.site.domain.redo
import com.rensaar.solarlayout.site.domain.redrawObstacle
import com.rensaar.solarlayout.site.domain.removeObstacle
import com.rensaar.solarlayout.site.domain.undo
import com.rensaar.solarlayout.testing.AdapterDatabase
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.throwables.shouldThrowExactly
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.flywaydb.core.Flyway
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase
import org.springframework.context.annotation.Import
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import javax.sql.DataSource

/**
 * Drafts, sites and revisions on real Postgres with PostGIS: they come back
 * whole, without rounding, only to their own tenant, and the tables refuse a
 * second site or draft for a project and a change made from an old version.
 *
 * The PostGIS types are in the schema `public`, so it is on the search path.
 */
@DataJpaTest(
    properties = [
        "spring.flyway.schemas=site",
        "spring.datasource.hikari.data-source-properties.currentSchema=site,public",
    ],
)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(
    PostgisTestDatabase::class,
    AdapterDatabase::class,
    CurrentTenant::class,
    TenantFilterConfiguration::class,
    SpringTransactions::class,
    JpaSiteImportRepository::class,
    JpaSiteRepository::class,
    JpaSiteRevisionRepository::class,
    JpaDefaultSetbacks::class,
    JpaWordList::class,
)
class SitePersistenceTest {
    @Autowired private lateinit var imports: JpaSiteImportRepository

    @Autowired private lateinit var sites: JpaSiteRepository

    @Autowired private lateinit var revisions: JpaSiteRevisionRepository

    @Autowired private lateinit var setbacks: JpaDefaultSetbacks

    @Autowired private lateinit var wordList: JpaWordList

    @Autowired private lateinit var scope: CurrentTenant

    @Autowired private lateinit var transactions: SpringTransactions

    @Autowired private lateinit var dataSource: DataSource

    @Autowired private lateinit var ids: IdGenerator

    @Autowired private lateinit var clock: UtcClock

    private val user = UserId(UUID.randomUUID())
    private val key = StorageKey("tenants/ten_a/sites/1/land.kml")

    // Postgres keeps microseconds.
    private fun now() = clock.now().truncatedTo(ChronoUnit.MICROS)

    @Test
    fun `a draft comes back whole, with every kind of shape, defect and fact, and its suggested outlines`() {
        val tenant = TenantId.next(ids)
        val draft = reviewedDraft(tenant)

        inTenant(tenant) { imports.add(draft, key, user) }

        val found = read(tenant) { imports.find(draft.id) }
        found shouldBe draft
        // The draft has what this test is about.
        found
            ?.shapes
            .orEmpty()
            .flatMap { it.defects }
            .map { it.kind to it.reason } shouldContainExactlyInAnyOrder
            listOf(
                DefectKind.GAP to null,
                DefectKind.SELF_CROSSING to null,
                DefectKind.GAP to null,
                DefectKind.OTHER to OtherReason.TOO_FEW_CORNERS,
            )
        found?.suggestedOutlines.orEmpty().map { it.places } shouldContainExactly listOf(listOf(2), listOf(1))
        read(tenant) { imports.originalFile("a".repeat(SHA_256_LENGTH)) } shouldBe key
    }

    @Test
    fun `a draft keeps the obstacles that its land encloses, and 1 from before has none`() {
        val tenant = TenantId.next(ids)
        val parcels = (0..8).map { Drawn.rectangle(it % 3 * 100, it / 3 * 100, 100, 100) }
        val shapes = parcels.mapIndexed { i, area -> UploadedShape(if (i == 4) "Pond" else "P$i", emptyList(), area) }
        val draft = draft(tenant, ProjectId.next(ids), shapes)
        inTenant(tenant) { imports.add(draft, key, user) }

        fun enclosed() = read(tenant) { imports.find(draft.id) }?.suggestedOutlines?.first()?.enclosed

        enclosed() shouldBe listOf(5)
        JdbcTemplate(dataSource).update(
            "UPDATE site_import SET suggested_outlines = suggested_outlines #- '{0,enclosed}' WHERE id = ?",
            draft.id.uuid,
        ) shouldBe 1
        enclosed() shouldBe emptyList()
    }

    @Test
    fun `a change to a draft is stored, and a change from an old version is refused`() {
        val tenant = TenantId.next(ids)
        val draft = reviewedDraft(tenant)
        inTenant(tenant) { imports.add(draft, key, user) }

        val changed =
            draft
                .joinPoints(Selection.Places(6, 7, 8), Drawn.names, null, now())
                .undoRepair(GAP, DefectKind.GAP, null, Drawn.starting, now())
                .describe(LINE, "Renamed", ObstacleDescription(ObstacleKind.ROAD, width = Length(7.0)), now())
        val stored = inTenant(tenant) { imports.replace(changed, user) }

        stored shouldBe changed.copy(version = 1)
        read(tenant) { imports.find(draft.id) } shouldBe stored
        shouldThrow<StaleVersion> { inTenant(tenant) { imports.replace(draft.discard(now()), user) } }
        read(tenant) { imports.find(draft.id) } shouldBe stored
    }

    @Test
    fun `what the user did is stored as it was touched, so that each change is undone and redone later`() {
        val tenant = TenantId.next(ids)
        val site = newSite(tenant, ProjectId.next(ids))
        // With only a strip of the last plot, so the import takes nothing itself.
        val open = AreaShape(Drawn.path(345 to 200, 395 to 200, 395 to 250, 345 to 250))
        val parts = listOf(Drawn.rectangle(345, 0, 50, 30), Drawn.rectangle(345, 30, 50, 10), open)
        val tower = UploadedShape("T", emptyList(), Drawn.point(355, 10))
        val uploaded = parts.map { UploadedShape(null, listOf("North"), it) } + tower
        val draft = draft(tenant, site.site.projectId, uploaded, site.revision)
        val tree = ObstacleDescription(ObstacleKind.TREE, height = Length(25.0), canopyWidth = Length(6.0))
        val reviewed =
            draft
                .undoRepair(OPEN, DefectKind.GAP, site.revision, Drawn.starting, now())
                .acceptOutlines(setOf(1), ObstacleWords(ObstacleWordList.words), Drawn.names, site.revision, now())
                .mark(Selection.Places(OPEN, TOWER), Mark.OBSTACLE, Drawn.names, now())
                .resolve(OPEN, Resolution.CloseWithStraightLine, site.revision, Drawn.starting, now())
                .describe(TOWER, "Tree", tree, now(), GivenSetback(Length(3.0)))
                .describe(TOWER, "Tree", tree, now(), GivenSetback(null))
                .givePlotSetback(GivenSetback(Length(8.0)), now())
                .givePlotSetback(GivenSetback(null), now())
                .checkObstacles(now())
                .confirmMatch(
                    JOINED,
                    site.revision.plots
                        .last()
                        .id,
                    site.revision,
                    Drawn.starting,
                    now(),
                )
        inTenant(tenant) { sites.add(site, user) }
        inTenant(tenant) { imports.add(draft, key, user) }

        fun store(import: SiteImport): SiteImport {
            val stored = inTenant(tenant) { imports.replace(import, user) }
            return read(tenant) { imports.find(draft.id) }.also { it shouldBe stored } ?: stored
        }

        var found = store(reviewed)
        // The draft has what this test is about.
        found.answered.size shouldBe 1
        found.changes.flatMap { it.added }.map { it.joinedFrom } shouldContainExactly listOf(listOf(1, 2))
        repeat(reviewed.changes.size) { found = store(found.undo(now())) }
        found.shapes shouldBe draft.shapes
        repeat(reviewed.changes.size) { found = store(found.redo(now())) }
        found.shapes shouldBe reviewed.shapes

        // A new change takes the number of an undone one.
        found = store(found.undo(now()).undo(now()))
        store(found.mark(Selection.Places(TOWER), Mark.LEFT_OUT, Drawn.names, now())).canRedo shouldBe false
        store(read(tenant) { imports.find(draft.id) }!!.discard(now())).changes.shouldBeEmpty()
    }

    @Test
    fun `who keeps shared land and a joined plot with its own setback are stored, undone and redone`() {
        val tenant = TenantId.next(ids)
        val shapes =
            listOf(Drawn.rectangle(0, 0, 100, 100), Drawn.rectangle(90, 0, 80, 100), Drawn.rectangle(160, 0, 50, 50))
        val uploaded = shapes.map { UploadedShape("P", emptyList(), it) }
        val draft = draft(tenant, ProjectId.next(ids), uploaded, null)
        val solved =
            draft
                .mark(Selection.Places(1, 2, 3), Mark.PLOT, Drawn.names, now())
                .describe(1, "P", null, now(), GivenSetback(Length(9.0)))
                .keepSharedLand(keeper = 3, other = 2, current = null, now())
                .keepSharedLand(keeper = 2, other = 3, current = null, now())
                .joinPlots(1, 2, current = null, now())
        inTenant(tenant) { imports.add(draft, key, user) }

        fun store(import: SiteImport): SiteImport {
            val stored = inTenant(tenant) { imports.replace(import, user) }
            return read(tenant) { imports.find(draft.id) }.also { it shouldBe stored } ?: stored
        }

        var found = store(solved)
        found.shapes.last().ownSetback shouldBe Length(9.0)
        repeat(2) { found = store(found.undo(now())) }
        found.sharedLandAnswers shouldContainExactly listOf(SharedLandAnswer(keeper = 3, other = 2))
        repeat(2) { found = store(found.redo(now())) }
        found.shapes shouldBe solved.shapes
        found.sharedLandAnswers shouldBe solved.sharedLandAnswers
    }

    @Test
    fun `an obstacle added by hand is stored in each form, drawn again and undone, and keeps its origin`() {
        val tenant = TenantId.next(ids)
        val site = newSite(tenant, ProjectId.next(ids))
        val edit = edit(tenant, site)
        val area = Drawn.rectangle(5, 5, 9, 9)

        fun add(
            to: SiteImport,
            kind: ObstacleKind,
            shape: Shape,
        ) = to.addObstacle(kind, shape, Drawn.names, now())
        val withTree = add(edit, ObstacleKind.TREE, Drawn.point(5, 5))
        val withRoad = add(withTree, ObstacleKind.ROAD, Drawn.line(0 to 0, 9 to 9))
        val withPond = add(withRoad, ObstacleKind.WATER_BODY, area)
        val drawn =
            withPond
                .redrawObstacle(withTree.shapes.size, area, now())
                .removeObstacle(LINE_OF_SITE, now())
                .givePlotSetback(GivenSetback(Length(8.0)), now())
        inTenant(tenant) { sites.add(site, user) }
        inTenant(tenant) { imports.add(edit, null, user) }

        fun store(import: SiteImport): SiteImport {
            val stored = inTenant(tenant) { imports.replace(import, user) }
            return read(tenant) { imports.find(edit.id) }.also { it shouldBe stored } ?: stored
        }
        var found = store(drawn)
        repeat(drawn.changes.size) { found = store(found.undo(now())) }
        found.shapes shouldBe edit.shapes
        repeat(drawn.changes.size) { found = store(found.redo(now())) }
        found.shapes shouldBe drawn.shapes

        val second = site.site.revise(found.confirm(1, now()).land, ids, Drawn.timeZones, now())
        inTenant(tenant) { sites.revise(second, user) }
        second.revision.plotSetback shouldBe Length(8.0)
        read(tenant) { revisions.find(site.site.id, 2) } shouldBe second.revision
        second.revision.obstacles
            .map { it.origin }
            .toSet() shouldBe setOf(Origin.BY_HAND)

        // A draft of a new file holds them after its own shape.
        val newFile = draft(tenant, site.site.projectId, listOf(shape("A")), second.revision)
        inTenant(tenant) {
            imports.replace(checkNotNull(imports.find(edit.id)).discard(now()), user)
            imports.add(newFile, key, user)
        }
        newFile.shapes.map { it.origin } shouldBe listOf(Origin.FILE) + second.revision.obstacles.map { it.origin }
        read(tenant) { imports.find(newFile.id) } shouldBe newFile
    }

    @Test
    fun `a draft keeps its matches with the revision it started from, with or without a file`() {
        val tenant = TenantId.next(ids)
        val project = ProjectId.next(ids)
        val site = newSite(tenant, project)
        inTenant(tenant) { sites.add(site, user) }
        // It reaches into the other plot, so the user may choose it for that one.
        val corrected = UploadedShape("A", emptyList(), Drawn.rectangle(10, 0, 295, 50))
        val again = draft(tenant, project, listOf(corrected, beside), site.revision)
        val edit = edit(tenant, site)

        inTenant(tenant) { imports.add(again, key, user) }
        val confirmed =
            again.confirmMatch(
                1,
                site.revision.plots
                    .last()
                    .id,
                site.revision,
                Drawn.starting,
                now(),
            )
        val stored = inTenant(tenant) { imports.replace(confirmed, user) }

        // The draft has what this test is about.
        again.differentLand shouldBe false
        again.shapes.count { it.match != null } shouldBe 2
        stored.shapes.map { it.nameInFile } shouldContainExactly listOf("A", "B")
        read(tenant) { imports.find(again.id) } shouldBe stored
        // Without its shapes, the draft still names the revision it started from.
        read(tenant) { imports.overview(again.id) }?.let { it.siteId to it.startedFrom } shouldBe
            (site.site.id to site.revision.number)
        inTenant(tenant) {
            imports.replace(stored.discard(now()), user)
        }
        inTenant(tenant) { imports.add(edit, null, user) }
        read(tenant) { imports.find(edit.id) } shouldBe edit
    }

    @Test
    fun `an import's shapes and a project's imports come in pages`() {
        val tenant = TenantId.next(ids)
        val project = ProjectId.next(ids)
        val drafts = List(3) { draft(tenant, project, listOf(shape("A"), shape("B"), shape("C"))) }
        inTenant(tenant) { drafts.forEach { imports.add(it.discard(now()), key, user) } }
        // Newest first. IDs made in the same millisecond have no order of their own.
        val newest = drafts.map { it.id }.sortedByDescending { it.toString() }

        val first = read(tenant) { imports.page(project, null, PageRequest(null, 2)) }
        first.items.map { it.id } shouldContainExactly newest.take(2)
        first.hasMore shouldBe true
        read(
            tenant,
        ) { imports.page(project, null, PageRequest(newest[1].uuid, 2)) }.items.map { it.id } shouldContainExactly
            newest.drop(2)
    }

    @Test
    fun `a project has at most 1 draft, beside its closed imports`() {
        val tenant = TenantId.next(ids)
        val project = ProjectId.next(ids)
        val (closed, first, second) = List(3) { draft(tenant, project, listOf(shape("A"))) }
        inTenant(tenant) { imports.add(closed.discard(now()), key, user) }
        inTenant(tenant) { imports.add(first, key, user) }

        shouldThrow<DuplicateKey> { inTenant(tenant) { imports.add(second, key, user) } }
        read(tenant) { imports.inProgress(project) } shouldBe first.id
        read(tenant) { imports.page(project, ImportState.DRAFT, PageRequest(null, 10)) }
            .items
            .map { it.id } shouldContainExactly listOf(first.id)
    }

    @Test
    fun `a project with several drafts from before the limit keeps the 1 that changed last`() {
        val before = "site_before_one_draft"
        val flyway =
            Flyway
                .configure()
                .dataSource(dataSource)
                .schemas(before)
                .cleanDisabled(false)
        flyway.load().clean()
        flyway.target("9").load().migrate()
        val (project, other) = List(2) { UUID.randomUUID() }
        val jdbc = JdbcTemplate(dataSource)

        fun import(
            of: UUID,
            state: String,
            changed: String,
        ) = UUID.randomUUID().also {
            jdbc.update(
                """
                INSERT INTO $before.site_import (id, tenant_id, project_id, state, not_shown, source_date,
                    source_added_by, created_at, created_by, updated_at, updated_by)
                VALUES (?, ?, ?, ?, '[]', now(), ?, now(), ?, ?::timestamptz, ?)
                """,
                it,
                user.uuid,
                of,
                state,
                user.uuid,
                user.uuid,
                changed,
                user.uuid,
            )
        }
        val expected =
            mapOf(
                import(project, "DRAFT", "2026-12-18T10:00:00Z") to "DISCARDED",
                import(project, "DRAFT", "2026-12-18T12:00:00Z") to "DRAFT",
                import(project, "DRAFT", "2026-12-18T11:00:00Z") to "DISCARDED",
                import(project, "CONFIRMED", "2026-12-18T13:00:00Z") to "CONFIRMED",
                import(other, "DRAFT", "2026-12-18T09:00:00Z") to "DRAFT",
            )

        flyway.target("10").load().migrate()

        jdbc
            .query("SELECT id, state FROM $before.site_import") { row, _ ->
                row.getObject("id", UUID::class.java) to row.getString("state")
            }.toMap() shouldBe expected
    }

    @Test
    fun `a site keeps each revision as it was made`() {
        val tenant = TenantId.next(ids)
        val project = ProjectId.next(ids)
        val first = newSite(tenant, project)
        inTenant(tenant) { sites.add(first, user) }

        val second = first.site.revise(land(), ids, Drawn.timeZones, now())
        val stored = inTenant(tenant) { sites.revise(second, user) }

        stored shouldBe second.site.copy(version = 1)
        read(tenant) { sites.ofProject(project) } shouldBe stored
        read(tenant) { revisions.find(first.site.id, 1) } shouldBe first.revision
        read(tenant) { revisions.find(first.site.id, 2) } shouldBe second.revision
        read(tenant) { revisions.summary(first.site.id, 2) } shouldBe SiteRevisionSummary.of(second.revision)
        shouldThrow<StaleVersion> { inTenant(tenant) { sites.revise(second, user) } }
        read(tenant) { revisions.summaries(first.site.id) } shouldContainExactly
            listOf(second, first).map { SiteRevisionSummary.of(it.revision) }
    }

    @Test
    fun `a project has at most 1 site`() {
        val tenant = TenantId.next(ids)
        val project = ProjectId.next(ids)
        val first = newSite(tenant, project)
        inTenant(tenant) { sites.add(first, user) }

        shouldThrow<DuplicateKey> { inTenant(tenant) { sites.add(newSite(tenant, project), user) } }
        read(tenant) { sites.ofProject(project) } shouldBe first.site
    }

    @Test
    fun `a removed site is kept and not found, and its project can get a new 1`() {
        val tenant = TenantId.next(ids)
        val project = ProjectId.next(ids)
        val (site, revision) = newSite(tenant, project)
        inTenant(tenant) { sites.add(RevisedSite(site, revision), user) }

        inTenant(tenant) { sites.remove(site.remove(openDraft = null, toldOf = null, now()), user) }

        read(tenant) { sites.find(site.id) }.shouldBeNull()
        read(tenant) { sites.ofProject(project) }.shouldBeNull()
        read(tenant) { revisions.find(site.id, 1) } shouldBe revision
        val next = newSite(tenant, project)
        inTenant(tenant) { sites.add(next, user) }
        read(tenant) { sites.ofProject(project) } shouldBe next.site
    }

    @Test
    fun `of 2 changes that are stored at the same moment, the second is told that the draft changed`() {
        val tenant = TenantId.next(ids)
        val draft = draft(tenant, ProjectId.next(ids), listOf(shape("A"), beside))
        val (first, second) = listOf(1, 2).map { draft.mark(Selection.Places(it), Mark.PLOT, Drawn.names, now()) }
        inTenant(tenant) { imports.add(draft, key, user) }

        // The first is written and not yet committed, so the second waits for it.
        val refused =
            inTenant(tenant) {
                imports.replace(first, user)
                CompletableFuture
                    .supplyAsync { runCatching { inTenant(tenant) { imports.replace(second, user) } } }
                    .also { waitUntilAWriteWaits() }
            }

        shouldThrow<StaleVersion> { refused.get(10, TimeUnit.SECONDS).getOrThrow() }
        read(tenant) { imports.find(draft.id) } shouldBe first.copy(version = 1)
    }

    private fun waitUntilAWriteWaits() {
        val waiting = "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'"
        val jdbc = JdbcTemplate(dataSource)
        val end = System.nanoTime() + TimeUnit.SECONDS.toNanos(10)
        while (jdbc.queryForObject(waiting, Int::class.java) == 0) {
            check(System.nanoTime() < end) { "No write waits for another" }
            Thread.sleep(10)
        }
    }

    @Test
    fun `of a removal and a confirmation at the same moment, only the first is stored`() {
        fun confirm(
            draft: SiteImport,
            site: Site,
        ) {
            val (confirmed, land) = draft.confirm(site.currentRevision, now())
            imports.replace(confirmed, user)
            sites.revise(site.revise(land, ids, Drawn.timeZones, now()), user)
        }

        fun remove(
            draft: SiteImport,
            site: Site,
        ) {
            imports.replace(draft.discard(now()), user)
            sites.remove(site.remove(draft.id, toldOf = draft.id, now()), user)
        }

        for ((first, second) in listOf(::remove to ::confirm, ::confirm to ::remove)) {
            val tenant = TenantId.next(ids)
            val project = ProjectId.next(ids)
            val revised = newSite(tenant, project)
            val draft =
                draft(tenant, project, listOf(shape("A")), revised.revision)
                    .mark(Selection.Places(1), Mark.PLOT, Drawn.names, now())
            inTenant(tenant) {
                sites.add(revised, user)
                imports.add(draft, key, user)
            }

            // The second reads the draft and the site before the first stores them.
            shouldThrow<StaleVersion> {
                inTenant(tenant) {
                    val read = checkNotNull(imports.find(draft.id))
                    val site = checkNotNull(sites.ofProject(project))
                    CompletableFuture.runAsync { inTenant(tenant) { first(draft, site) } }.join()
                    second(read, site)
                }
            }

            val state = read(tenant) { imports.find(draft.id) }?.state
            val site = read(tenant) { sites.ofProject(project) }
            (state to site?.currentRevision) shouldBe
                if (site == null) ImportState.DISCARDED to null else ImportState.CONFIRMED to 2
        }
    }

    @Test
    fun `a tenant cannot read another tenant's site or import, nor write into it`() {
        val (a, b) = TenantId.next(ids) to TenantId.next(ids)
        val project = ProjectId.next(ids)
        val draft = draft(a, project, listOf(shape("A")))
        val site = newSite(a, project)
        inTenant(a) {
            imports.add(draft, key, user)
            sites.add(site, user)
        }

        read(b) { imports.find(draft.id) }.shouldBeNull()
        read(b) { imports.overview(draft.id) }.shouldBeNull()
        read(b) { imports.inProgress(project) }.shouldBeNull()
        read(b) { imports.page(project, null, PageRequest(null, 10)) }.items.shouldBeEmpty()
        read(b) { sites.find(site.site.id) }.shouldBeNull()
        read(b) { sites.ofProject(project) }.shouldBeNull()
        read(b) { revisions.find(site.site.id, 1) }.shouldBeNull()
        read(b) { revisions.summaries(site.site.id) }.shouldBeEmpty()
        val other = ProjectId.next(ids)
        val next = site.site.revise(land(), ids, Drawn.timeZones, now())
        val removed = site.site.remove(openDraft = null, toldOf = null, now())
        shouldThrow<StaleVersion> { inTenant(b) { imports.replace(draft.discard(now()), user) } }
        shouldThrow<StaleVersion> { inTenant(b) { sites.revise(next, user) } }
        shouldThrow<StaleVersion> { inTenant(b) { sites.remove(removed, user) } }
        // For a project without a site or an import, so only the tenant is wrong.
        shouldThrowExactly<DataIntegrityViolationException> { inTenant(b) { sites.add(newSite(a, other), user) } }
        shouldThrowExactly<DataIntegrityViolationException> {
            inTenant(b) { imports.add(draft(a, other, listOf(shape("B"))), key, user) }
        }
        read(a) { sites.find(site.site.id) } shouldBe site.site
        read(a) { imports.page(project, null, PageRequest(null, 10)) }.items.map { it.id } shouldContainExactly
            listOf(draft.id)
    }

    @Test
    fun `the default setbacks are the table the domain expert gave`() {
        read(TenantId.next(ids)) { setbacks.all() } shouldContainExactlyInAnyOrder Setbacks.table
    }

    @Test
    fun `the word list is the one in the model`() {
        read(TenantId.next(ids)) { wordList.all() } shouldContainExactlyInAnyOrder ObstacleWordList.words
    }

    @Test
    fun `accepted obstacles are stored as a change to undo`() {
        val tenant = TenantId.next(ids)
        val draft = draft(tenant, ProjectId.next(ids), listOf(shape("Land")))
        val suggestions = SiteSuggestions(ObstacleWords(ObstacleWordList.words), SetbackRules(Setbacks.table))
        inTenant(tenant) { imports.add(draft, key, user) }

        inTenant(tenant) {
            imports.replace(draft.acceptObstacles(emptySet(), suggestions, now()), user)
        }

        read(tenant) { imports.find(draft.id) }?.changes?.map { it.action } shouldBe
            listOf(UserAction.ACCEPT_OBSTACLES)
    }

    private fun <T> inTenant(
        tenant: TenantId,
        block: () -> T,
    ): T = scope.runAs(tenant) { transactions.write(block) }

    private fun <T> read(
        tenant: TenantId,
        block: () -> T,
    ): T = scope.runAs(tenant) { transactions.read(block) }

    private fun source() =
        Source(
            date = now(),
            addedBy = user,
            file = OriginalFile("land.kml", "a".repeat(SHA_256_LENGTH), 10, "kml"),
            coordinateSystem = "WGS 84",
            accuracy = Length(0.5),
            surveyDate = LocalDate.parse("2026-11-30"),
        )

    private fun shape(name: String) = UploadedShape(name, listOf("North", "Plots"), Drawn.rectangle(0, 0, 50, 50))

    private val beside = UploadedShape("B", listOf("North"), Drawn.rectangle(300, 0, 50, 50))

    private fun draft(
        tenant: TenantId,
        project: ProjectId,
        shapes: List<UploadedShape>,
        current: SiteRevision? = null,
    ): SiteImport {
        val notShown = NotShownKind.entries.map { NotShown(it, "Map") } + NotShown(NotShownKind.LINK, null)
        return NewImports(
            ids,
            Drawn.names,
        ).fromFile(
            ProjectToChange(tenant, project, null),
            UploadedLand(shapes, notShown, source()),
            current,
            Drawn.suggestions,
            now(),
        )
    }

    /** Every kind of shape: with a hole, with a gap, crossing itself, and a line with a gap marked as a plot. */
    private fun reviewedDraft(tenant: TenantId): SiteImport {
        val hole = Drawn.corners(10, 10, 5, 5)
        val open = AreaShape(Drawn.path(0 to 100, 50 to 100, 50 to 150, 0 to 150), listOf(Drawn.corners(10, 110, 5, 5)))
        val crossing = AreaShape(Drawn.path(0 to 200, 50 to 250, 50 to 200, 0 to 250, 0 to 200))
        val shapes =
            listOf(
                UploadedShape("Holed", listOf("North"), Drawn.rectangle(0, 0, 50, 50, hole), "0.25 ha"),
                UploadedShape("Open", emptyList(), open),
                UploadedShape(null, emptyList(), crossing),
                UploadedShape("Line", emptyList(), Drawn.line(0 to 300, 50 to 300)),
                UploadedShape("Boundary", emptyList(), Drawn.line(0 to 400, 50 to 400, 50 to 450, 0 to 450)),
                UploadedShape("P1", emptyList(), Drawn.point(0, 500)),
                UploadedShape("P2", emptyList(), Drawn.point(50, 500)),
                UploadedShape("P3", emptyList(), Drawn.point(50, 550)),
                UploadedShape("Flat", emptyList(), AreaShape(Drawn.path(0 to 600, 50 to 600, 0 to 600))),
                UploadedShape("Track", listOf("North"), Drawn.line(20 to 20, 40 to 40)),
            )
        val line = ObstacleDescription(ObstacleKind.TRANSMISSION_LINE, Voltage(220_000.0), LineCurrent.DC, Length(25.0))
        return draft(tenant, ProjectId.next(ids), shapes)
            .mark(Selection.Places(1, BOUNDARY), Mark.PLOT, Drawn.names, now())
            .mark(Selection.Places(LINE), Mark.OBSTACLE, Drawn.names, now())
            .describe(LINE, "TL", line, now(), GivenSetback(Length(30.0)))
    }

    private fun edit(
        tenant: TenantId,
        site: RevisedSite,
    ) = NewImports(ids, Drawn.names)
        .fromCurrentRevision(ProjectToChange(tenant, site.site.projectId, null), site.revision, user, now())

    private fun newSite(
        tenant: TenantId,
        project: ProjectId,
    ): RevisedSite = NewSites(ids, Drawn.timeZones).add(tenant, project, existing = null, land(), now())

    private fun land(): ConfirmedLand =
        draft(TenantId.next(ids), ProjectId.next(ids), listOf(shape("A"), beside))
            .let { it.copy(shapes = it.shapes + reviewedDraft(it.tenantId).shapes[LINE - 1].copy(place = 3)) }
            .mark(Selection.Places(1, 2), Mark.PLOT, Drawn.names, now())
            .confirm(null, now())
            .land

    @SpringBootApplication
    class TestApplication

    private companion object {
        const val GAP = 2
        const val OPEN = 3
        const val TOWER = 4
        const val JOINED = 5
        const val LINE = 4
        const val LINE_OF_SITE = 3
        const val BOUNDARY = 5
        const val SHA_256_LENGTH = 64
    }
}
