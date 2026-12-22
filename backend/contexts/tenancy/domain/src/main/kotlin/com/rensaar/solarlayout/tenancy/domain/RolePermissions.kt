package com.rensaar.solarlayout.tenancy.domain

import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantRole

/**
 * The 1 place that turns a role into permissions (ADR 012). An admin holds
 * every permission. A member works on projects (ADR 030) and their
 * sites, and manages the tenant's equipment (ADR 032): everything but
 * inviting people and deleting a project (ADR 046). The 2 roles are Clerk's built-in ones (ADR 034). Each
 * later context adds its permissions here.
 */
object RolePermissions {
    private val member =
        setOf(
            Permission.PROJECT_READ,
            Permission.PROJECT_CREATE,
            Permission.PROJECT_UPDATE,
            Permission.PROJECT_ARCHIVE,
            Permission.PROJECT_RESTORE,
            Permission.EQUIPMENT_READ,
            Permission.EQUIPMENT_MANAGE,
            Permission.SITE_READ,
            Permission.SITE_MANAGE,
        )

    fun of(role: TenantRole): Set<Permission> =
        when (role) {
            TenantRole.ADMIN -> Permission.entries.toSet()
            TenantRole.MEMBER -> member
        }
}
