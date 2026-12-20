package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.domain.ImportProgress
import com.rensaar.solarlayout.site.adapter.web.api.AreaToFix as ApiAreaToFix
import com.rensaar.solarlayout.site.adapter.web.api.ImportProgress as ApiImportProgress

internal fun ImportProgress.toResponse() =
    ApiImportProgress(
        areasToFix = areasToFix.map { ApiAreaToFix(it.place, it.name) },
        plotsAccepted = plotsAccepted,
        plotsToFix = plotsToFix,
        obstaclesWithoutFacts = obstaclesWithoutFacts,
        obstaclesChecked = obstaclesChecked,
        questionsOpen = questionsOpen,
        questionsAnswered = questionsAnswered,
        readyToConfirm = readyToConfirm,
    )
