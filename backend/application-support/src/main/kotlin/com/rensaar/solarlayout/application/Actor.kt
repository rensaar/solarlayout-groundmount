package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId

/**
 * Who runs a use case: a user acting in 1 tenant, with the permissions their
 * role gives there. Built from the verified session token on each request,
 * never from the local copy of identity data (ADR 009).
 *
 * [role] is for showing to the user. Checks use [permissions] (ADR 012).
 */
data class Actor(
    val tenantId: TenantId,
    val userId: UserId,
    val role: TenantRole,
    val permissions: Set<Permission>,
    val staff: Boolean,
) {
    fun holds(permission: Permission): Boolean = permission in permissions
}
