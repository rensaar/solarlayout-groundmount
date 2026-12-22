package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.application.AccessDenied
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.fakes.FakeEventLog
import com.rensaar.solarlayout.application.fakes.FakeTransactions
import com.rensaar.solarlayout.application.fakes.NOW
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.clock
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.application.invoke
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Invitation
import com.rensaar.solarlayout.tenancy.domain.RolePermissions
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

/** Each use case's access rule, and what it does once access is granted. */
class AccessTest {
    private val transactions = FakeTransactions()
    private val tenants = FakeTenants()
    private val users = FakeUsers()
    private val clerk = FakeIdentityProvider()
    private val events = FakeEventLog()

    private val admin = actor(TenantRole.ADMIN, RolePermissions.of(TenantRole.ADMIN))
    private val tenant = Tenant(admin.tenantId, IdpOrganizationRef("org_2rao"), "Rao Solar", NOW)
    private val adminUser = UserAccount(admin.userId, IdpUserRef("user_2asha"), EmailAddress("asha@example.com"), null)

    init {
        tenants.rows += tenant
        users.rows += adminUser
    }

    @Test
    fun `staff read any tenant, whichever tenant they act in`() {
        val staff = actor(TenantRole.MEMBER, staff = true)

        GetTenantForStaff(tenants, transactions)(staff, tenant.id) shouldBe tenant
    }

    @Test
    fun `a tenant admin who is not staff cannot use the staff read`() {
        shouldThrow<AccessDenied> { GetTenantForStaff(tenants, transactions)(admin, tenant.id) }
    }

    @Test
    fun `staff asking for a tenant that does not exist get not found`() {
        shouldThrow<NotFound> { GetTenantForStaff(tenants, transactions)(actor(staff = true), TenantId.next(ids)) }
    }

    @Test
    fun `me shows the token's role and permissions with the copy's user and tenant`() {
        val me = GetMe(users, tenants, transactions)(admin)

        me.user shouldBe adminUser
        me.tenant shouldBe tenant
        me.role shouldBe TenantRole.ADMIN
        me.permissions shouldContainExactly
            listOf(
                Permission.EQUIPMENT_MANAGE,
                Permission.EQUIPMENT_READ,
                Permission.MEMBER_INVITE,
                Permission.PROJECT_ARCHIVE,
                Permission.PROJECT_CREATE,
                Permission.PROJECT_DELETE,
                Permission.PROJECT_READ,
                Permission.PROJECT_RESTORE,
                Permission.PROJECT_UPDATE,
                Permission.SITE_MANAGE,
                Permission.SITE_READ,
            )
    }

    @Test
    fun `a member may not invite`() {
        val caller = actor(TenantRole.MEMBER, RolePermissions.of(TenantRole.MEMBER), tenantId = admin.tenantId)

        shouldThrow<AccessDenied> { inviteMember(enabled = true)(caller, INVITATION) }
        clerk.invitations.shouldBeEmpty()
    }

    @Test
    fun `while invitations are switched off, an admin's invitation goes nowhere`() {
        shouldThrow<NotFound> { inviteMember(enabled = false)(admin, INVITATION) }

        clerk.invitations.shouldBeEmpty()
        events.recorded.shouldBeEmpty()
    }

    @Test
    fun `once switched on, an admin's invitation goes to Clerk and is audited`() {
        inviteMember(enabled = true)(admin, INVITATION)

        clerk.invitations.single() shouldBe Triple(tenant.idpRef, INVITATION, adminUser.idpRef)
        events.recorded.single().apply {
            action shouldBe "member.invited"
            tenantId shouldBe admin.tenantId
            details shouldBe mapOf("role" to "member")
        }
    }

    private fun inviteMember(enabled: Boolean) =
        InviteMember(enabled, users, tenants, clerk, CommonPorts(transactions, events, clock, ids))

    private companion object {
        val INVITATION = Invitation(EmailAddress("vikram@example.com"), TenantRole.MEMBER)
    }
}
