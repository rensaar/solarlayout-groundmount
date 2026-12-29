package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.site.domain.AreaLimit
import com.rensaar.solarlayout.site.domain.ObstacleWords
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.ReviewedImport
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteSuggestions
import com.rensaar.solarlayout.site.domain.reviewed

/**
 * What an import is reviewed against: the project's [site], the revision that
 * the import [startedFrom], the default [setbacks], the obstacle
 * [words] and the area [limit].
 *
 * Read it before the import. Before each query, the database layer compares
 * every shape it has loaded with its row, so a query after a draft of
 * thousands of shapes costs far more than the same query before it.
 */
internal class ReviewBasis(
    val site: Site?,
    val startedFrom: SiteRevision?,
    val setbacks: SetbackRules,
    val words: ObstacleWords,
    val limit: AreaLimit,
) {
    val suggestions get() = SiteSuggestions(words, setbacks)
}

/** What this [import] is reviewed against. Call it inside a transaction. */
internal fun SiteStores.basisOf(import: SiteImportOverview) =
    basisOf(sites.ofProject(import.projectId)) { startOf(import) }

/** What an import that starts now is reviewed against: the current revision. Call it inside a transaction. */
internal fun SiteStores.basisOfNew(project: ProjectId): ReviewBasis {
    val site = sites.ofProject(project)
    return basisOf(site) { site?.let { revisions.find(it.id, it.currentRevision) } }
}

/** Reads the revision last: it can hold as many shapes as the draft. */
private fun SiteStores.basisOf(
    site: Site?,
    startedFrom: () -> SiteRevision?,
): ReviewBasis {
    val setbacks = setbackRules()
    val words = obstacleWords()
    return ReviewBasis(site, startedFrom(), setbacks, words, areaLimit)
}

/** The import with what it is reviewed against, in the order that costs least. Call it inside a transaction. */
internal fun SiteStores.importWithBasis(id: SiteImportId): Pair<SiteImport, ReviewBasis> {
    val basis = imports.overview(id)?.let(::basisOf)
    val import = imports.find(id)
    if (basis == null || import == null) throw NotFound("site import $id")
    return import to basis
}

/** As [importWithBasis], with only the obstacles added by hand that the import keeps or the user removed (Q88). */
internal fun SiteStores.reviewedWithBasis(id: SiteImportId): Pair<ReviewedImport, ReviewBasis> {
    val (import, basis) = importWithBasis(id)
    return import.reviewed(basis.setbacks) to basis
}
