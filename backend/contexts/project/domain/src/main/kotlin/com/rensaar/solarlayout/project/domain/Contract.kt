package com.rensaar.solarlayout.project.domain

import com.rensaar.solarlayout.sharedkernel.Power
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations

/** How a project came about. It is information only: nothing is calculated from it (A18). */
enum class ContractKind {
    /** Won in a tender, usually from a government body. */
    TENDER,

    /** A power purchase agreement: the power is sold directly to a business, without a tender. */
    PPA,

    /** The plant supplies its own owners, group captive included. */
    CAPTIVE,
}

/**
 * What was agreed for a project (ADR 047). It holds a [kind], a capacity or
 * both. Build it with [of]: with neither there is no contract.
 */
class Contract private constructor(
    val kind: ContractKind?,
    /** The AC power in the grid connection agreement, at the point of interconnection. */
    val capacityAc: Power?,
) {
    override fun equals(other: Any?) = other is Contract && kind == other.kind && capacityAc == other.capacityAc

    override fun hashCode() = listOf(kind, capacityAc).hashCode()

    companion object {
        /** The contract, or null when neither value is known. A capacity is more than 0 W. */
        fun of(
            kind: ContractKind? = null,
            capacityAc: Power? = null,
        ): Contract? {
            val violations = Violations()
            if (capacityAc != null && capacityAc.watts <= 0.0) violations.add("capacityAc", ViolationCode.NOT_POSITIVE)
            violations.throwIfAny()
            return if (kind == null && capacityAc == null) null else Contract(kind, capacityAc)
        }
    }
}
