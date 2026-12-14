package com.rensaar.solarlayout.tenancy.domain

import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantRole

/**
 * The 1 place that turns a role into permissions (ADR 012). An admin holds
 * every permission. A member works on projects (ADR 030) and manages the
 * tenant's equipment (ADR 032); a viewer reads both. Each later context adds
 * its permissions here.
 */
object RolePermissions {
    private val viewer = setOf(Permission.PROJECT_READ, Permission.EQUIPMENT_READ)
    private val member =
        viewer + setOf(Permission.PROJECT_CREATE, Permission.PROJECT_UPDATE, Permission.EQUIPMENT_MANAGE)

    fun of(role: TenantRole): Set<Permission> =
        when (role) {
            TenantRole.ADMIN -> Permission.entries.toSet()
            TenantRole.MEMBER -> member
            TenantRole.VIEWER -> viewer
        }
}
