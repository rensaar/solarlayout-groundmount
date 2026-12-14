package com.rensaar.solarlayout.tenancy.domain

import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantRole

/**
 * The 1 place that turns a role into permissions (ADR 012). In the first
 * release an admin holds every permission; a member and a viewer gain
 * permissions as the contexts that need them arrive.
 */
object RolePermissions {
    fun of(role: TenantRole): Set<Permission> =
        when (role) {
            TenantRole.ADMIN -> Permission.entries.toSet()
            TenantRole.MEMBER -> emptySet()
            TenantRole.VIEWER -> emptySet()
        }
}
