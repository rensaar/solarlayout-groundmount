package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.Blocker
import com.rensaar.solarlayout.site.domain.Problem
import com.rensaar.solarlayout.site.domain.Readiness
import com.rensaar.solarlayout.site.adapter.web.api.Notice as ApiNotice
import com.rensaar.solarlayout.site.adapter.web.api.NoticeKind as ApiNoticeKind
import com.rensaar.solarlayout.site.adapter.web.api.ProblemKind as ApiProblemKind
import com.rensaar.solarlayout.site.adapter.web.api.Readiness as ApiReadiness

// The contract's readiness (contracts/site.yaml): 1 item for each kind, with
// its count, in the order the kinds were first found. A refused confirmation
// gives its blockers in the same shape. The names of the enum values are the
// same on both sides.

internal fun List<Problem>.toResponse() =
    groupingBy { it.kind }.eachCount().map { (kind, count) -> Blocker(ApiProblemKind.valueOf(kind.name), count) }

internal fun Readiness.toResponse() =
    ApiReadiness(
        blockers.toResponse(),
        notices.groupingBy { it.kind }.eachCount().map { (kind, count) ->
            ApiNotice(ApiNoticeKind.valueOf(kind.name), count)
        },
    )
