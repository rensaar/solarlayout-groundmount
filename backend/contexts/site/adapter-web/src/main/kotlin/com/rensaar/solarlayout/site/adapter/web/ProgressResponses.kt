package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.domain.ImportProgress
import com.rensaar.solarlayout.site.adapter.web.api.AreaToFix as ApiAreaToFix
import com.rensaar.solarlayout.site.adapter.web.api.ImportProgress as ApiImportProgress
import com.rensaar.solarlayout.site.adapter.web.api.PlotToFix as ApiPlotToFix

internal fun ImportProgress.toResponse() =
    ApiImportProgress(
        plotsSuggested = plotsSuggested,
        obstaclesSuggested = obstaclesSuggested,
        areasToFix = areasToFix.map { ApiAreaToFix(it.place, it.name) },
        plotsAccepted = plotsAccepted,
        plotsToFix = plotsToFix.map { ApiPlotToFix(it.place, it.name) },
        boundaryDone = boundaryDone,
        obstaclesWithoutType = obstaclesWithoutType,
        obstaclesChecked = obstaclesChecked,
        questionsOpen = questionsOpen.map { it.place },
        questionsAnswered = questionsAnswered,
        readyToConfirm = readyToConfirm,
    )
