package com.rensaar.solarlayout.system.adapter.runtime

import com.rensaar.solarlayout.system.application.BuildInfoSource
import com.rensaar.solarlayout.system.domain.BuildInfo
import com.rensaar.solarlayout.system.domain.Commit
import com.rensaar.solarlayout.system.domain.Version
import org.springframework.boot.info.BuildProperties
import org.springframework.stereotype.Component

/**
 * The build information from `META-INF/build-info.properties`, which the
 * bootstrap build writes with the project version and the git commit. Read
 * once: it cannot change while the process runs.
 */
@Component
class SpringBootBuildInfoSource(
    properties: BuildProperties,
) : BuildInfoSource {
    private val buildInfo =
        BuildInfo(
            version = Version(checkNotNull(properties.version) { "The build has no version" }),
            commit = Commit(checkNotNull(properties.get("commit")) { "The build has no commit" }),
        )

    override fun buildInfo() = buildInfo
}
