package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.ObstacleWords
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteSuggestions
import com.rensaar.solarlayout.site.domain.TimeZones

/** Where the site context keeps what it knows. */
class SiteStores(
    val imports: SiteImportRepository,
    val sites: SiteRepository,
    val revisions: SiteRevisionRepository,
    private val setbacks: DefaultSetbacks,
    private val wordList: WordList,
) {
    /** The revision that an import started from; null for a project that had no site. */
    internal fun startOf(import: SiteImport): SiteRevision? = startOf(import.siteId, import.startedFrom)

    internal fun startOf(import: SiteImportOverview): SiteRevision? = startOf(import.siteId, import.startedFrom)

    private fun startOf(
        site: SiteId?,
        number: Int?,
    ) = if (site == null || number == null) null else revisions.find(site, number)

    /** The default setbacks as rules. Call it inside a transaction. */
    fun setbackRules() = SetbackRules(setbacks.all())

    /** What suggests a site in a draft. Call it inside a transaction. */
    internal fun siteSuggestions() = SiteSuggestions(obstacleWords(), setbackRules())

    internal fun obstacleWords() = ObstacleWords(wordList.all())
}

/** What the domain asks the outside world: the words for a default name, and the time zone of a place. */
class SiteRules(
    val names: DefaultNames,
    val timeZones: TimeZones,
)

/** The use cases on a project's site and its imports, which their endpoints share. */
class SiteUseCases(
    stores: SiteStores,
    files: LandFiles,
    projects: Projects,
    rules: SiteRules,
    ports: CommonPorts,
) {
    private val drafts = Drafts(stores, rules.names, ports)

    val startImport = StartImportFromFile(stores, files, projects, rules, ports)
    val startEdit = StartImportFromCurrentRevision(stores, rules, ports)
    val listImports = ListSiteImports(stores, projects, ports)
    val getImport = GetSiteImport(stores, ports)
    val listShapes = ListDraftShapes(stores, ports)
    val getGeometry = GetDraftGeometry(stores, ports)
    val getFacts = GetDraftFacts(stores, ports)
    val listChanges = ListSiteChanges(stores, ports)
    val listCandidates = ListMatchCandidates(stores, ports)
    val listOutlines = ListSuggestedOutlines(stores, ports)
    val getSuggestion = GetSiteSuggestion(stores, ports)
    val listInMapArea = ListShapesInMapArea(stores, ports)

    val mark = MarkShapes(drafts)
    val acceptOutlines = AcceptOutlines(drafts, stores)
    val acceptObstacles = AcceptObstacles(drafts, stores)
    val joinPoints = JoinPoints(drafts)
    val resolve = ResolveDefect(drafts)
    val undoRepair = UndoRepair(drafts)
    val describe = DescribeShape(drafts)
    val confirmMatch = ConfirmMatch(drafts)
    val markAsNew = MarkAsNew(drafts)
    val undo = UndoChange(drafts)
    val redo = RedoChange(drafts)
    val checkObstacles = CheckObstacles(drafts)
    val discard = DiscardSiteImport(drafts)
    val confirm = ConfirmSiteImport(stores, rules, ports)

    val getSite = GetProjectSite(stores, ports)
    val listRevisions = ListSiteRevisions(stores, ports)
    val getRevision = GetSiteRevision(stores, ports)
    val getPreview = GetBuildableAreaPreview(stores, ports)
    val getOriginalFile = GetOriginalFile(stores, files, ports)
}
