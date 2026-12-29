package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.sharedkernel.Voltage
import com.rensaar.solarlayout.site.adapter.web.api.ChangedSetbackAfter
import com.rensaar.solarlayout.site.adapter.web.api.ChangedSetbackBefore
import com.rensaar.solarlayout.site.adapter.web.api.DraftShapeAssumedVoltage
import com.rensaar.solarlayout.site.adapter.web.api.LineVoltages
import com.rensaar.solarlayout.site.adapter.web.api.LineVoltagesAssumed
import com.rensaar.solarlayout.site.adapter.web.api.LineVoltagesStandardInner
import com.rensaar.solarlayout.site.adapter.web.api.SiteSetbackDistance
import com.rensaar.solarlayout.site.adapter.web.api.SiteSetbackWithoutOwn
import com.rensaar.solarlayout.site.domain.ChangedSetback
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.LineSetbacks
import com.rensaar.solarlayout.site.domain.SiteSetback
import com.rensaar.solarlayout.site.adapter.web.api.ChangedSetback as ApiChangedSetback
import com.rensaar.solarlayout.site.adapter.web.api.LineCurrent as ApiLineCurrent
import com.rensaar.solarlayout.site.adapter.web.api.SetbackFrom as ApiSetbackFrom
import com.rensaar.solarlayout.site.adapter.web.api.SiteSetback as ApiSiteSetback

// The contract's shapes of the site's setbacks, and of the voltages that the
// setback of a transmission line comes from (contracts/site.yaml).

internal fun SiteSetback.toResponse() =
    ApiSiteSetback(
        distance = SiteSetbackDistance(distance.metres, SiteSetbackDistance.Unit.M),
        from = ApiSetbackFrom.valueOf(from.name),
        withoutOwn = SiteSetbackWithoutOwn(withoutOwn.metres, SiteSetbackWithoutOwn.Unit.M),
    )

internal fun ChangedSetback.toResponse() =
    ApiChangedSetback(
        before = ChangedSetbackBefore(before.metres, ChangedSetbackBefore.Unit.M),
        after = ChangedSetbackAfter(after.metres, ChangedSetbackAfter.Unit.M),
    )

internal fun Voltage.toAssumed() = DraftShapeAssumedVoltage(volts, DraftShapeAssumedVoltage.Unit.V)

/** The voltages to choose from for a line of this [current] (Q107). */
internal fun LineSetbacks.toResponse(current: LineCurrent) =
    LineVoltages(
        lineCurrent = ApiLineCurrent.valueOf(current.name),
        standard =
            standardVoltages(current).map { LineVoltagesStandardInner(it.volts, LineVoltagesStandardInner.Unit.V) },
        assumed = assumedVoltage(current)?.let { LineVoltagesAssumed(it.volts, LineVoltagesAssumed.Unit.V) },
    )
