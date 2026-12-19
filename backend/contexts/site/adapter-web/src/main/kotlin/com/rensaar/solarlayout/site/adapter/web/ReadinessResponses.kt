package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.Blocker
import com.rensaar.solarlayout.site.application.ShapeFilter
import com.rensaar.solarlayout.site.domain.NoticeKind
import com.rensaar.solarlayout.site.domain.Problem
import com.rensaar.solarlayout.site.domain.ProblemKind
import com.rensaar.solarlayout.site.domain.Readiness
import org.springframework.core.convert.converter.Converter
import org.springframework.stereotype.Component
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

/** The shapes to show, from the blocker and the notice a request names. */
internal fun filterOf(
    blocker: ApiProblemKind?,
    notice: ApiNoticeKind?,
    insidePlot: Int?,
) = ShapeFilter(
    blocker?.let { ProblemKind.valueOf(it.name) },
    notice?.let { NoticeKind.valueOf(it.name) },
    insidePlot,
)

/** Reads the `blocker` query parameter in the contract's form, such as `no-type`. */
@Component
class BlockerConverter : Converter<String, ApiProblemKind> {
    override fun convert(source: String): ApiProblemKind = ApiProblemKind.forValue(source)
}

/** Reads the `notice` query parameter in the contract's form, such as `split-plot`. */
@Component
class NoticeConverter : Converter<String, ApiNoticeKind> {
    override fun convert(source: String): ApiNoticeKind = ApiNoticeKind.forValue(source)
}
