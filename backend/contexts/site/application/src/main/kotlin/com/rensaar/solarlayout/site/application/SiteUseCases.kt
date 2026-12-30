package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.site.domain.AreaLimit
import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.ObstacleWords
import com.rensaar.solarlayout.site.domain.SetbackRules
import com.rensaar.solarlayout.site.domain.SiteId
import com.rensaar.solarlayout.site.domain.SiteImport
import com.rensaar.solarlayout.site.domain.SiteRevision
import com.rensaar.solarlayout.site.domain.SiteSuggestions
import com.rensaar.solarlayout.site.domain.TimeZones

/** Where the site context keeps what it knows, and the [areaLimit], a setting of the platform (Q117). */
class SiteStores(
    val imports: SiteImportRepository,
    val sites: SiteRepository,
    val revisions: SiteRevisionRepository,
    private val setbacks: DefaultSetbacks,
    private val wordList: WordList,
    internal val areaLimit: AreaLimit,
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
    private val gate = ProjectGate(projects, stores, ports)
    private val drafts = Drafts(stores, rules.names, ports)

    val startImport = StartImportFromFile(gate, stores, files, rules, ports)
    val startEdit = StartImportFromCurrentRevision(gate, stores, rules, ports)
    val listImports = ListSiteImports(gate, stores, ports)
    val getImport = GetSiteImport(gate, stores, ports)
    val getGeometry = GetDraftGeometry(gate, stores, ports)
    val getFacts = GetDraftFacts(gate, stores, ports)
    val listChanges = ListSiteChanges(gate, stores, ports)
    val listCandidates = ListMatchCandidates(gate, stores, ports)
    val listOutlines = ListSuggestedOutlines(gate, stores, ports)
    val getSuggestion = GetSiteSuggestion(gate, stores, ports)
    val listInMapArea = ListShapesInMapArea(gate, stores, ports)
    val getOverlapAnswers = GetOverlapAnswers(gate, stores, ports)
    val checkLand = CheckLand(gate, stores, drafts.names, ports)

    val mark = MarkShapes(gate, drafts)
    val acceptOutlines = AcceptOutlines(gate, drafts)
    val acceptObstacles = AcceptObstacles(gate, drafts)
    val joinPoints = JoinPoints(gate, drafts)
    val joinPlots = JoinPlots(gate, drafts)
    val keepSharedLand = KeepSharedLand(gate, drafts)
    val resolve = ResolveDefect(gate, drafts)
    val undoRepair = UndoRepair(gate, drafts)
    val describe = DescribeShape(gate, drafts)
    val givePlotSetback = GivePlotSetback(gate, drafts)
    val confirmMatch = ConfirmMatch(gate, drafts)
    val markAsNew = MarkAsNew(gate, drafts)
    val undo = UndoChange(gate, drafts)
    val redo = RedoChange(gate, drafts)
    val checkObstacles = CheckObstacles(gate, drafts)
    val discard = DiscardSiteImport(gate, drafts)
    val confirm = ConfirmSiteImport(gate, stores, rules, ports)

    val addObstacle = AddObstacle(gate, drafts)
    val redrawObstacle = RedrawObstacle(gate, drafts)
    val removeObstacle = RemoveObstacle(gate, drafts)
    val bringBackObstacle = BringBackObstacle(gate, drafts)
    val listObstacleTypes = ListObstacleTypes(stores, ports)
    val checkDrawnShape = CheckDrawnShape()

    val getSite = GetProjectSite(gate, stores, ports)
    val listRevisions = ListSiteRevisions(gate, stores, ports)
    val getRevision = GetSiteRevision(gate, stores, ports)
    val remove = RemoveSite(gate, stores, ports)
    val getPreview = GetBuildableAreaPreview(gate, stores, ports)
    val getDraftPreview = GetDraftBuildableAreaPreview(gate, stores, ports)
    val getOriginalFile = GetOriginalFile(gate, stores, files, ports)
}
