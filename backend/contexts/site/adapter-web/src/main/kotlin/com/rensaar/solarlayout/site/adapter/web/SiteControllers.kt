package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.site.adapter.web.api.BuildableAreaPreview
import com.rensaar.solarlayout.site.adapter.web.api.Download
import com.rensaar.solarlayout.site.adapter.web.api.DraftFacts
import com.rensaar.solarlayout.site.adapter.web.api.DraftGeometry
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapePage
import com.rensaar.solarlayout.site.adapter.web.api.LandFileLimits
import com.rensaar.solarlayout.site.adapter.web.api.LandUploadsApi
import com.rensaar.solarlayout.site.adapter.web.api.MatchCandidate
import com.rensaar.solarlayout.site.adapter.web.api.MatchCandidateDistance
import com.rensaar.solarlayout.site.adapter.web.api.MatchCandidates
import com.rensaar.solarlayout.site.adapter.web.api.NotCandidate
import com.rensaar.solarlayout.site.adapter.web.api.NotCandidateLimit
import com.rensaar.solarlayout.site.adapter.web.api.ShapesInMapArea
import com.rensaar.solarlayout.site.adapter.web.api.SiteChangePage
import com.rensaar.solarlayout.site.adapter.web.api.SiteImportPage
import com.rensaar.solarlayout.site.adapter.web.api.SiteImportsApi
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevisionPage
import com.rensaar.solarlayout.site.adapter.web.api.SitesApi
import com.rensaar.solarlayout.site.adapter.web.api.StartSiteImport
import com.rensaar.solarlayout.site.adapter.web.api.Upload
import com.rensaar.solarlayout.site.adapter.web.api.UploadRequest
import com.rensaar.solarlayout.site.application.GetBuildableAreaPreview
import com.rensaar.solarlayout.site.application.GetDraftFacts
import com.rensaar.solarlayout.site.application.GetLandFileLimits
import com.rensaar.solarlayout.site.application.GetOriginalFile
import com.rensaar.solarlayout.site.application.GetSiteRevision
import com.rensaar.solarlayout.site.application.ImportReview
import com.rensaar.solarlayout.site.application.ListDraftShapes
import com.rensaar.solarlayout.site.application.ListMatchCandidates
import com.rensaar.solarlayout.site.application.ListShapesInMapArea
import com.rensaar.solarlayout.site.application.ListSiteChanges
import com.rensaar.solarlayout.site.application.ListSiteImports
import com.rensaar.solarlayout.site.application.ListSiteRevisions
import com.rensaar.solarlayout.site.application.RemoveSite
import com.rensaar.solarlayout.site.application.SiteOverview
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.application.StartLandFileUpload
import com.rensaar.solarlayout.site.domain.ChangeKind
import com.rensaar.solarlayout.site.domain.ImportState
import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.Cursors
import com.rensaar.solarlayout.web.ETags
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.util.UriComponentsBuilder
import java.net.URI
import com.rensaar.solarlayout.site.adapter.web.api.ChangeKind as ApiChangeKind
import com.rensaar.solarlayout.site.adapter.web.api.ImportState as ApiImportState
import com.rensaar.solarlayout.site.adapter.web.api.NotCandidateCause as ApiNotCandidateCause
import com.rensaar.solarlayout.site.adapter.web.api.NoticeKind as ApiNoticeKind
import com.rensaar.solarlayout.site.adapter.web.api.ProblemKind as ApiProblemKind
import com.rensaar.solarlayout.site.adapter.web.api.Site as ApiSite
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport as ApiSiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteRevision as ApiSiteRevision

// The site endpoints (contracts/site.yaml). Each turns the request into a use
// case's command and the result into the contract's shape; the
// Idempotency-Key is the shared filter's (ADR 031).

/** Uploads of land files to the tenant's part of storage. */
@RestController
class LandUploadsController(
    private val startUpload: StartLandFileUpload,
    private val getLimits: GetLandFileLimits,
) : LandUploadsApi {
    override fun createLandFileUpload(uploadRequest: UploadRequest): ResponseEntity<Upload> {
        val command = StartLandFileUpload.Command(uploadRequest.fileName, uploadRequest.sizeBytes)
        return ResponseEntity.status(HttpStatus.CREATED).body(startUpload(CurrentActor.get(), command).toResponse())
    }

    override fun getLandFileLimits(): ResponseEntity<LandFileLimits> =
        ResponseEntity.ok(LandFileLimits(getLimits(CurrentActor.get(), Unit).bytes))
}

/** The imports of a project's land, and the shapes in them. */
@RestController
class SiteImportsController(
    private val site: SiteUseCases,
) : SiteImportsApi {
    override fun startSiteImport(
        projectId: String,
        startSiteImport: StartSiteImport,
        idempotencyKey: String?,
    ): ResponseEntity<ApiSiteImport> {
        val project = ProjectId.parse(projectId)
        val actor = CurrentActor.get()
        val started =
            startSiteImport.startedWith(
                fromFile = { site.startImport(actor, it.toCommand(project)) },
                edit = { site.startEdit(actor, project) },
            )
        val address = addressOf(SiteImportsApi.PATH_GET_SITE_IMPORT, started.import.id)
        return ResponseEntity
            .created(URI.create(address))
            .eTag(ETags.of(started.import.version))
            .body(started.toResponse())
    }

    override fun listSiteImports(
        projectId: String,
        cursor: String?,
        limit: Int,
        state: ApiImportState?,
    ): ResponseEntity<SiteImportPage> {
        val request = PageRequest(cursor?.let(Cursors::idIn), limit)
        val inState = state?.let { ImportState.valueOf(it.name) }
        val query = ListSiteImports.Query(ProjectId.parse(projectId), request, inState)
        val page = site.listImports(CurrentActor.get(), query)
        val next =
            page.items.lastOrNull()?.takeIf { page.hasMore }?.let {
                val more = mapOf("state" to state?.value)
                nextPage(SiteImportsApi.PATH_LIST_SITE_IMPORTS, projectId, Cursors.of(it.id.uuid), limit, more)
            }
        return ResponseEntity.ok(SiteImportPage(page.items.map { it.toResponse() }, next))
    }

    override fun getSiteImport(importId: String): ResponseEntity<ApiSiteImport> =
        ok(site.getImport(CurrentActor.get(), SiteImportId.parse(importId)))

    override fun listDraftShapes(
        importId: String,
        blocker: ApiProblemKind?,
        notice: ApiNoticeKind?,
        insidePlot: Int?,
        cursor: String?,
        limit: Int,
    ): ResponseEntity<DraftShapePage> {
        val filter = filterOf(blocker, notice, insidePlot)
        val query = ListDraftShapes.Query(SiteImportId.parse(importId), cursor?.let(::numberIn), limit, filter)
        val listed = site.listShapes(CurrentActor.get(), query)
        val page = listed.page
        val next =
            page.items.lastOrNull()?.takeIf { page.hasMore }?.let {
                val more =
                    mapOf(
                        "blocker" to blocker?.value,
                        "notice" to notice?.value,
                        "insidePlot" to insidePlot?.toString(),
                    )
                nextPage(SiteImportsApi.PATH_LIST_DRAFT_SHAPES, importId, cursorOf(it.place), limit, more)
            }
        return ResponseEntity.ok(DraftShapePage(page.items.map { it.toResponse(listed.facts) }, next))
    }

    override fun listSiteChanges(
        importId: String,
        cursor: String?,
        limit: Int,
        kind: ApiChangeKind?,
    ): ResponseEntity<SiteChangePage> {
        // The cursor is how many changes came before, of the kind asked for.
        // Those of the revision never move, and added ones follow them.
        val before = cursor?.let(::numberIn) ?: 0
        val query =
            ListSiteChanges.Query(
                SiteImportId.parse(importId),
                before,
                limit,
                kind?.let {
                    ChangeKind.valueOf(it.name)
                },
            )
        val page = site.listChanges(CurrentActor.get(), query)
        val next = cursorOf(before + page.items.size).takeIf { page.hasMore }
        return ResponseEntity.ok(
            SiteChangePage(
                page.items.map { it.toResponse() },
                next?.let {
                    nextPage(
                        SiteImportsApi.PATH_LIST_SITE_CHANGES,
                        importId,
                        it,
                        limit,
                        mapOf("kind" to kind?.value),
                    )
                },
            ),
        )
    }

    override fun getDraftGeometry(importId: String): ResponseEntity<DraftGeometry> {
        val shapes = site.getGeometry(CurrentActor.get(), SiteImportId.parse(importId))
        return ResponseEntity.ok(DraftGeometry(shapes.map { it.toGeometryResponse() }))
    }

    override fun getDraftFacts(
        importId: String,
        blocker: ApiProblemKind?,
        notice: ApiNoticeKind?,
        insidePlot: Int?,
    ): ResponseEntity<DraftFacts> {
        val query = GetDraftFacts.Query(SiteImportId.parse(importId), filterOf(blocker, notice, insidePlot))
        return ResponseEntity.ok(site.getFacts(CurrentActor.get(), query).toResponse())
    }

    override fun listShapesInMapArea(
        west: Double,
        south: Double,
        east: Double,
        north: Double,
        importId: String,
        leftOut: Boolean,
    ): ResponseEntity<ShapesInMapArea> {
        val area = mapAreaOf(Position(west, south), Position(east, north), leftOut, field = "south")
        val query = ListShapesInMapArea.Query(SiteImportId.parse(importId), area)
        return ResponseEntity.ok(ShapesInMapArea(site.listInMapArea(CurrentActor.get(), query)))
    }

    override fun listMatchCandidates(
        importId: String,
        landId: String,
    ): ResponseEntity<MatchCandidates> {
        val query = ListMatchCandidates.Query(SiteImportId.parse(importId), landIdOf(landId))
        val choices = site.listCandidates(CurrentActor.get(), query)
        val items =
            choices.candidates.map { candidate ->
                MatchCandidate(
                    candidate.place,
                    candidate.overlap,
                    candidate.distance?.let { MatchCandidateDistance(it.metres, MatchCandidateDistance.Unit.M) },
                )
            }
        val others =
            choices.notCandidates.map { other ->
                NotCandidate(
                    other.place,
                    ApiNotCandidateCause.valueOf(other.cause.name),
                    other.limit?.let { NotCandidateLimit(it.metres, NotCandidateLimit.Unit.M) },
                )
            }
        return ResponseEntity.ok(MatchCandidates(landId, items, others))
    }
}

/** A project's site and its revisions. */
@RestController
class SitesController(
    private val site: SiteUseCases,
) : SitesApi {
    override fun getProjectSite(projectId: String): ResponseEntity<ApiSite> =
        ok(site.getSite(CurrentActor.get(), ProjectId.parse(projectId)))

    override fun removeSite(
        ifMatch: String,
        siteId: String,
        discards: String?,
    ): ResponseEntity<Unit> {
        val toldOf = discards?.let(SiteImportId::parse)
        site.remove(CurrentActor.get(), RemoveSite.Command(SiteId.parse(siteId), ETags.versionIn(ifMatch), toldOf))
        return ResponseEntity.noContent().build()
    }

    override fun listSiteRevisions(
        siteId: String,
        cursor: String?,
        limit: Int,
    ): ResponseEntity<SiteRevisionPage> {
        val query = ListSiteRevisions.Query(SiteId.parse(siteId), cursor?.let(::numberIn), limit)
        val page = site.listRevisions(CurrentActor.get(), query)
        val next =
            page.items.lastOrNull()?.takeIf { page.hasMore }?.let {
                nextPage(SitesApi.PATH_LIST_SITE_REVISIONS, siteId, cursorOf(it.number), limit)
            }
        return ResponseEntity.ok(SiteRevisionPage(page.items.map { it.toResponse() }, next))
    }

    override fun getSiteRevision(
        siteId: String,
        number: Int,
    ): ResponseEntity<ApiSiteRevision> {
        val query = GetSiteRevision.Query(SiteId.parse(siteId), number)
        return ResponseEntity.ok(site.getRevision(CurrentActor.get(), query).toResponse())
    }

    override fun getBuildableAreaPreview(
        siteId: String,
        number: Int,
    ): ResponseEntity<BuildableAreaPreview> {
        val query = GetBuildableAreaPreview.Query(SiteId.parse(siteId), number)
        return ResponseEntity.ok(site.getPreview(CurrentActor.get(), query).toResponse(query))
    }

    override fun getOriginalFile(
        siteId: String,
        number: Int,
    ): ResponseEntity<Download> {
        val query = GetOriginalFile.Query(SiteId.parse(siteId), number)
        return ResponseEntity.ok(site.getOriginalFile(CurrentActor.get(), query).toResponse())
    }
}

internal fun ok(review: ImportReview): ResponseEntity<ApiSiteImport> =
    ResponseEntity.ok().eTag(ETags.of(review.import.version)).body(review.toResponse())

internal fun ok(site: SiteOverview): ResponseEntity<ApiSite> =
    ResponseEntity.ok().eTag(ETags.of(site.site.version)).body(site.toResponse())

private fun addressOf(
    path: String,
    id: Any,
) = UriComponentsBuilder.fromPath(path).buildAndExpand(id).toUriString()

internal fun nextPage(
    path: String,
    id: String,
    cursor: String,
    limit: Int,
    filters: Map<String, String?> = emptyMap(),
) = UriComponentsBuilder
    .fromPath(path)
    .queryParam("limit", limit)
    .queryParam("cursor", cursor)
    .apply { filters.forEach { (name, value) -> if (value != null) queryParam(name, value) } }
    .buildAndExpand(id)
    .toUriString()
