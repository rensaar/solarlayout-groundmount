package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.ReadinessNotice
import com.rensaar.solarlayout.site.adapter.web.api.ReadinessProblem
import com.rensaar.solarlayout.site.domain.Notice
import com.rensaar.solarlayout.site.domain.Problem
import com.rensaar.solarlayout.site.domain.Readiness
import com.rensaar.solarlayout.site.adapter.web.api.NoticeKind as ApiNoticeKind
import com.rensaar.solarlayout.site.adapter.web.api.ProblemKind as ApiProblemKind
import com.rensaar.solarlayout.site.adapter.web.api.Readiness as ApiReadiness

// The contract's readiness (contracts/site.yaml). A refused confirmation
// gives its blockers in the same shape. The names of the enum values are the
// same on both sides.

internal fun Problem.toResponse() = ReadinessProblem(ApiProblemKind.valueOf(kind.name), place)

private fun Notice.toResponse() = ReadinessNotice(ApiNoticeKind.valueOf(kind.name), place)

internal fun Readiness.toResponse() = ApiReadiness(blockers.map { it.toResponse() }, notices.map { it.toResponse() })
