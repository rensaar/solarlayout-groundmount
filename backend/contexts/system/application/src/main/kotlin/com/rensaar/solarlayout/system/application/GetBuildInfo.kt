package com.rensaar.solarlayout.system.application

import com.rensaar.solarlayout.system.domain.BuildInfo

/** Where the build information comes from: an outbound port. */
fun interface BuildInfoSource {
    fun buildInfo(): BuildInfo
}

/** Reports which build is running. Public: it reveals no tenant data. */
class GetBuildInfo(
    private val source: BuildInfoSource,
) {
    operator fun invoke(): BuildInfo = source.buildInfo()
}
