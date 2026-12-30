package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.Page
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.domain.Area
import com.rensaar.solarlayout.site.domain.AreaLimit
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.DefaultSetback
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.site.domain.ObstacleWord
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.RevisedSite
import com.rensaar.solarlayout.site.domain.Shape
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteState
import com.rensaar.solarlayout.site.domain.UploadedShape

/**
 * Reads a made-up land file, 1 shape on each line: "point a 75,25",
 * "line b 75,25 75.1,25" or "area c 75,25 75.1,25 75.1,25.1 75,25". A name
 * may have its folder before it, as in "area north/c". Anything else cannot
 * be read.
 */
class FakeLandFileReader : LandFileReader {
    override fun read(bytes: ByteArray): LandFileContents {
        val lines = bytes.decodeToString().lines().filter { it.isNotBlank() }
        if (lines == listOf(TOO_LARGE)) throw UnreadableLandFile.TooLarge(TOO_LARGE_LIMIT)
        return LandFileContents(LandFileType.KML, "WGS 84", lines.map(::shape), emptyList())
    }

    companion object {
        /** A file of only this line is refused as over [TOO_LARGE_LIMIT]. */
        const val TOO_LARGE = "too-large"
        val TOO_LARGE_LIMIT = LandFileLimit(1_000)
    }

    private fun shape(line: String): UploadedShape {
        val words = line.split(' ')
        val positions = words.drop(2).map { it.split(',').map(String::toDouble).let { (x, y) -> Position(x, y) } }
        val path = words.getOrElse(1) { "" }.split('/')
        return UploadedShape(path.last(), path.dropLast(1), shape(words.first(), positions))
    }

    private fun shape(
        kind: String,
        positions: List<Position>,
    ): Shape =
        when (kind) {
            "point" -> PointShape(positions.single())
            "line" -> LineShape(positions)
            "area" -> AreaShape(positions)
            else -> throw UnreadableLandFile.NotKml("Not a shape: $kind")
        }
}

/** The area limit of the product: 10,000 ha (Q117). */
val fakeAreaLimit = AreaLimit(Area(100_000_000.0))

/** A few default setbacks: enough for the rules to load, with 132 kV assumed for an AC line. */
val fakeSetbacks =
    DefaultSetbacks {
        (ObstacleKind.entries - ObstacleKind.TRANSMISSION_LINE + null).map { DefaultSetback(it, Length(5.0)) } +
            listOf(
                fakeLineSetback(11_000.0, 3.5),
                fakeLineSetback(132_000.0, 13.5).copy(assumedWhenNotKnown = true),
                fakeLineSetback(220_000.0, 17.5),
                fakeLineSetback(500_000.0, 26.0).copy(lineCurrent = LineCurrent.DC),
            )
    }

private fun fakeLineSetback(
    volts: Double,
    metres: Double,
) = DefaultSetback(ObstacleKind.TRANSMISSION_LINE, Length(metres), Voltage(volts), LineCurrent.AC)

/** 2 words, 1 of them for a line, whose name may give a voltage. */
val fakeWordList =
    WordList {
        listOf(ObstacleWord("pond", ObstacleKind.WATER_BODY), ObstacleWord("tl", ObstacleKind.TRANSMISSION_LINE))
    }

/**
 * Sites and their revisions in memory, with the checks that the tables make:
 * 1 site for a project that is not removed, and the version. [tenant] stands
 * in for the tenant filter.
 */
class FakeSites :
    SiteRepository,
    SiteRevisionRepository {
    val rows = mutableMapOf<SiteId, Site>()
    val revisions = mutableListOf<SiteRevision>()
    var tenant: TenantId? = null

    private val active get() = rows.values.filter { it.state == SiteState.ACTIVE }

    override fun find(id: SiteId) = active.singleOrNull { it.id == id && it.tenantId == tenant }

    override fun ofProject(projectId: ProjectId) =
        active.singleOrNull { it.projectId == projectId && it.tenantId == tenant }

    override fun add(
        revised: RevisedSite,
        by: UserId,
    ) {
        val taken = active.any { it.projectId == revised.site.projectId }
        if (taken) throw DuplicateKey(IllegalStateException("${revised.site.projectId}"))
        rows[revised.site.id] = revised.site
        revisions += revised.revision
    }

    override fun revise(
        revised: RevisedSite,
        by: UserId,
    ): Site {
        val stored = store(revised.site)
        revisions += revised.revision
        return stored
    }

    override fun remove(
        removed: Site,
        by: UserId,
    ) {
        store(removed)
    }

    private fun store(site: Site): Site {
        if (rows.getValue(site.id).version != site.version) throw StaleVersion("${site.id}")
        return site.copy(version = site.version + 1).also { rows[site.id] = it }
    }

    // As in the table, a removed site's revisions stay: the use cases find the site first.
    private fun isOfTenant(id: SiteId) = rows[id]?.tenantId == tenant

    override fun find(
        siteId: SiteId,
        number: Int,
    ) = revisions.singleOrNull { it.siteId == siteId && it.number == number && isOfTenant(siteId) }

    override fun summary(
        siteId: SiteId,
        number: Int,
    ) = find(siteId, number)?.let(SiteRevisionSummary::of)

    override fun summaries(siteId: SiteId) =
        revisions
            .filter { it.siteId == siteId && isOfTenant(siteId) }
            .sortedByDescending { it.number }
            .map(SiteRevisionSummary::of)
}

/**
 * Site imports in memory, with the checks that the table makes: 1 draft for a
 * project, and the version. [tenant] stands in for the tenant filter.
 */
class FakeSiteImports : SiteImportRepository {
    val rows = mutableMapOf<SiteImportId, SiteImport>()
    private val files = mutableMapOf<String, StorageKey>()
    var tenant: TenantId? = null

    override fun find(id: SiteImportId) = rows[id]?.takeIf { it.tenantId == tenant }

    override fun overview(id: SiteImportId) = find(id)?.let(::overviewOf)

    override fun page(
        projectId: ProjectId,
        state: ImportState?,
        request: PageRequest,
    ): Page<SiteImportOverview> {
        val after = request.after
        val ofProject =
            rows.values
                .filter { it.projectId == projectId && it.tenantId == tenant }
                .filter { state == null || it.state == state }
                .sortedByDescending { it.id.uuid }
                .filter { after == null || it.id.uuid < after }
        return Page.of(ofProject.map(::overviewOf), request.limit)
    }

    override fun inProgress(projectId: ProjectId) =
        rows.values
            .singleOrNull { it.projectId == projectId && it.tenantId == tenant && it.state == ImportState.DRAFT }
            ?.id

    override fun add(
        import: SiteImport,
        file: StorageKey?,
        by: UserId,
    ) {
        val taken = rows.values.any { it.projectId == import.projectId && it.state == ImportState.DRAFT }
        if (taken) throw DuplicateKey(IllegalStateException("${import.projectId}"))
        rows[import.id] = import
        val checksum = import.source.file?.checksum
        if (file != null && checksum != null) files[checksum] = file
    }

    override fun replace(
        import: SiteImport,
        by: UserId,
    ): SiteImport {
        if (rows.getValue(import.id).version != import.version) throw StaleVersion("${import.id}")
        return import.copy(version = import.version + 1).also { rows[import.id] = it }
    }

    override fun originalFile(checksum: String) = files[checksum]

    private fun overviewOf(import: SiteImport) =
        SiteImportOverview(
            id = import.id,
            projectId = import.projectId,
            siteId = import.siteId,
            startedFrom = import.startedFrom,
            state = import.state,
            source = import.source,
            version = import.version,
            createdAt = import.createdAt,
            updatedAt = import.updatedAt,
        )
}
