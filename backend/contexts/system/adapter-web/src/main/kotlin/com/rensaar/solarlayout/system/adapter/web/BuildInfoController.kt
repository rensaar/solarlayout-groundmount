package com.rensaar.solarlayout.system.adapter.web

import com.rensaar.solarlayout.system.adapter.web.api.BuildInfoApi
import com.rensaar.solarlayout.system.application.GetBuildInfo
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RestController
import com.rensaar.solarlayout.system.adapter.web.api.BuildInfo as BuildInfoResponse

@RestController
class BuildInfoController(
    private val getBuildInfo: GetBuildInfo,
) : BuildInfoApi {
    override fun getBuildInfo(): ResponseEntity<BuildInfoResponse> {
        val build = getBuildInfo.invoke()
        return ResponseEntity.ok(BuildInfoResponse(version = build.version.text, commit = build.commit.hash))
    }
}
