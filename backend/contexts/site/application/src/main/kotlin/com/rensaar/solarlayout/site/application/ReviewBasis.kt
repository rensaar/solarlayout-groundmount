package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.site.domain.ObstacleWords
import com.rensaar.solarlayout.site.domain.ProjectId
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.Site
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteImportId
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteSuggestions

/**
 * What an import is reviewed against: the project's [site], the revision that
 * the import [startedFrom], the default [setbacks] and the obstacle [words].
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
) {
    val suggestions get() = SiteSuggestions(words, setbacks)
}

/** What this [import] is reviewed against. Call it inside a transaction. */
internal fun SiteStores.basisOf(import: SiteImportOverview) =
    ReviewBasis(sites.ofProject(import.projectId), startOf(import), setbackRules(), obstacleWords())

/** What an import that starts now is reviewed against: the current revision. Call it inside a transaction. */
internal fun SiteStores.basisOfNew(project: ProjectId): ReviewBasis {
    val site = sites.ofProject(project)
    val current = site?.let { revisions.find(it.id, it.currentRevision) }
    return ReviewBasis(site, current, setbackRules(), obstacleWords())
}

/** The import with what it is reviewed against, in the order that costs least. Call it inside a transaction. */
internal fun SiteStores.importWithBasis(id: SiteImportId): Pair<SiteImport, ReviewBasis> {
    val basis = imports.overview(id)?.let(::basisOf)
    val import = imports.find(id)
    if (basis == null || import == null) throw NotFound("site import $id")
    return import to basis
}
