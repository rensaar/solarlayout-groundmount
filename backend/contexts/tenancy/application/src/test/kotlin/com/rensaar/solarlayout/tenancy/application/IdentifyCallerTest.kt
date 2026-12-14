package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.fakes.FakeEventLog
import com.rensaar.solarlayout.application.fakes.FakeTransactions
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.clock
import com.rensaar.solarlayout.application.fakes.ids
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Membership
import com.rensaar.solarlayout.tenancy.domain.RolePermissions
import com.rensaar.solarlayout.tenancy.domain.UserAccount
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

class IdentifyCallerTest {
    private val scope = FakeTenantScope()
    private val users = FakeUsers()
    private val tenants = FakeTenants()
    private val memberships = FakeMemberships(scope)
    private val events = FakeEventLog()
    private val transactions = FakeTransactions()
    private val clerk =
        FakeIdentityProvider()
            .knows(ASHA, "asha@example.com", "Asha Rao")
            .knows(RAO_SOLAR, "Rao Solar")

    private val identifyCaller =
        IdentifyCaller(users, tenants, memberships, clerk, scope, CommonPorts(transactions, events, clock, ids))

    @Test
    fun `a new sign-up gets a user, a tenant and an admin membership, each audited`() {
        val actor = identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.ADMIN, staff = false))

        users.rows.single().apply {
            id shouldBe actor.userId
            email shouldBe EmailAddress("asha@example.com")
            name shouldBe "Asha Rao"
        }
        tenants.rows.single().apply {
            id shouldBe actor.tenantId
            name shouldBe "Rao Solar"
        }
        memberships.rows.single() shouldBe Membership(actor.tenantId, actor.userId, TenantRole.ADMIN)
        events.recorded.map { it.action } shouldContainExactly
            listOf("user.provisioned", "tenant.provisioned", "membership.provisioned")
        events.recorded.drop(1).map { it.tenantId } shouldContainExactly listOf(actor.tenantId, actor.tenantId)
        events.recorded.map { it.actorId }.toSet() shouldBe setOf(actor.userId)
    }

    @Test
    fun `the actor's permissions come from the token's role`() {
        identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.ADMIN, false)).permissions shouldBe
            Permission.entries.toSet()
        identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.MEMBER, true)).apply {
            role shouldBe TenantRole.MEMBER
            permissions shouldBe RolePermissions.of(TenantRole.MEMBER)
            staff shouldBe true
        }
    }

    @Test
    fun `a known caller is identified without writing anything`() {
        val first = identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.ADMIN, false))
        val writesAfterFirst = transactions.writes
        events.recorded.clear()

        val second = identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.ADMIN, false))

        second shouldBe first
        transactions.writes shouldBe writesAfterFirst
        events.recorded.shouldBeEmpty()
    }

    @Test
    fun `a user who joins a second tenant keeps their user ID and gains a second membership`() {
        clerk.knows(NIRMAN, "Nirman Energy")
        val first = identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.ADMIN, false))

        val second = identifyCaller(CallerClaims(ASHA, NIRMAN, TenantRole.MEMBER, false))

        second.userId shouldBe first.userId
        second.tenantId shouldBe tenants.rows.single { it.idpRef == NIRMAN }.id
        memberships.rows shouldHaveSize 2
    }

    @Test
    fun `when a concurrent request creates the user first, the caller gets that user`() {
        val winner = UserAccount(UserId.next(ids), ASHA, EmailAddress("asha@example.com"), "Asha Rao")
        users.concurrentlyAdded = winner

        val actor = identifyCaller(CallerClaims(ASHA, RAO_SOLAR, TenantRole.ADMIN, false))

        actor.userId shouldBe winner.id
        users.rows shouldContainExactly listOf(winner)
        events.recorded.map { it.action } shouldContainExactly listOf("tenant.provisioned", "membership.provisioned")
    }

    private companion object {
        val ASHA = IdpUserRef("user_2asha")
        val RAO_SOLAR = IdpOrganizationRef("org_2rao")
        val NIRMAN = IdpOrganizationRef("org_2nirman")
    }
}
