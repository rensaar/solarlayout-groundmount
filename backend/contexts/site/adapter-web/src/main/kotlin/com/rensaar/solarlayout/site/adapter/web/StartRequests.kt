package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.site.adapter.web.api.FileToImport
import com.rensaar.solarlayout.site.adapter.web.api.StartSiteImport
import com.rensaar.solarlayout.site.application.StartImportFromFile
import com.rensaar.solarlayout.site.domain.ProjectId

// What a site import starts from (contracts/site.yaml).

/** Runs what the request gives to start from: [fromFile], or [edit] for the current revision. Exactly 1 is given. */
internal fun <T> StartSiteImport.startedWith(
    fromFile: (FileToImport) -> T,
    edit: () -> T,
): T =
    listOfNotNull(file?.let { { fromFile(it) } }, fromCurrentRevision?.let { edit })
        .singleOrNull()
        ?.invoke() ?: throw invalid("file")

internal fun FileToImport.toCommand(projectId: ProjectId) =
    StartImportFromFile.Command(projectId, key, fileName, accuracy?.let { Length(it.value) }, surveyDate)
