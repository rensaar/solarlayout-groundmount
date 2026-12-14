package com.rensaar.solarlayout.tenancy.domain

import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantRole
import io.kotest.matchers.collections.shouldContainExactlyInAnyOrder
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

class RolePermissionsTest {
    @Test
    fun `an admin holds every permission`() {
        RolePermissions.of(TenantRole.ADMIN) shouldBe Permission.entries.toSet()
    }

    @Test
    fun `a member works on projects and equipment but invites no one`() {
        RolePermissions.of(TenantRole.MEMBER) shouldContainExactlyInAnyOrder
            listOf(
                Permission.PROJECT_READ,
                Permission.PROJECT_CREATE,
                Permission.PROJECT_UPDATE,
                Permission.EQUIPMENT_READ,
                Permission.EQUIPMENT_MANAGE,
            )
    }

    @Test
    fun `a viewer only reads projects and equipment`() {
        RolePermissions.of(TenantRole.VIEWER) shouldBe setOf(Permission.PROJECT_READ, Permission.EQUIPMENT_READ)
    }
}
