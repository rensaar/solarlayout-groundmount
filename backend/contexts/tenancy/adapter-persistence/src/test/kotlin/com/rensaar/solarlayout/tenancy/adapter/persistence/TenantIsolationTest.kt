package com.rensaar.solarlayout.tenancy.adapter.persistence

import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.persistence.CurrentTenant
import com.rensaar.solarlayout.persistence.SpringTransactions
import com.rensaar.solarlayout.persistence.TenantFilterConfiguration
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Membership
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount
import com.rensaar.solarlayout.testing.AdapterDatabase
import com.rensaar.solarlayout.testing.PostgisTestDatabase
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.assertions.throwables.shouldThrowAny
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase
import org.springframework.context.annotation.Import
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional

/**
 * Tenant A cannot read or write tenant B's memberships, and with no tenant in
 * scope nothing is read or written (architecture, "Tenant isolation"). Runs
 * against real Postgres, with the context's own migration.
 */
@DataJpaTest(properties = ["spring.flyway.schemas=tenancy", "spring.datasource.hikari.schema=tenancy"])
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(
    PostgisTestDatabase::class,
    AdapterDatabase::class,
    CurrentTenant::class,
    TenantFilterConfiguration::class,
    SpringTransactions::class,
    JpaTenantRepository::class,
    JpaUserAccountRepository::class,
    JpaMembershipRepository::class,
)
class TenantIsolationTest {
    @Autowired private lateinit var tenants: JpaTenantRepository

    @Autowired private lateinit var users: JpaUserAccountRepository

    @Autowired private lateinit var memberships: JpaMembershipRepository

    @Autowired private lateinit var scope: CurrentTenant

    @Autowired private lateinit var transactions: SpringTransactions

    @Autowired private lateinit var ids: IdGenerator

    @Autowired private lateinit var clock: UtcClock

    @Test
    fun `a tenant reads its own memberships and none of another tenant's`() {
        val (a, b) = newTenant() to newTenant()
        val user = newUser()
        val membership = Membership(a, user, TenantRole.ADMIN)
        scope.runAs(a) { transactions.write { memberships.add(membership, user) } }

        scope.runAs(a) { transactions.read { memberships.find(user) } } shouldBe membership
        scope.runAs(b) { transactions.read { memberships.find(user) } }.shouldBeNull()
    }

    @Test
    fun `a tenant cannot write a membership into another tenant`() {
        val (a, b) = newTenant() to newTenant()
        val user = newUser()

        shouldThrowAny {
            scope.runAs(b) { transactions.write { memberships.add(Membership(a, user, TenantRole.ADMIN), user) } }
        }
        scope.runAs(a) { transactions.read { memberships.find(user) } }.shouldBeNull()
    }

    @Test
    fun `with no tenant in scope, nothing is read and nothing is written`() {
        val a = newTenant()
        val (member, outsider) = newUser() to newUser()
        scope.runAs(a) { transactions.write { memberships.add(Membership(a, member, TenantRole.MEMBER), member) } }

        transactions.read { memberships.find(member) }.shouldBeNull()
        shouldThrowAny { transactions.write { memberships.add(Membership(a, outsider, TenantRole.MEMBER), outsider) } }
    }

    @Test
    fun `a write inside a read fails instead of being dropped`() {
        shouldThrowAny { transactions.read { newUser() } }
    }

    @Test
    fun `a second record for the same Clerk organisation is a duplicate key`() {
        val existing = newTenant()
        val again = transactions.read { tenants.findById(existing) }!!.copy(id = TenantId.next(ids))

        shouldThrow<DuplicateKey> { transactions.write { tenants.add(again, newUser()) } }
    }

    private fun newTenant(): TenantId {
        val tenant = Tenant(TenantId.next(ids), IdpOrganizationRef("org_${ids.next()}"), "Rao Solar", clock.now())
        transactions.write { tenants.add(tenant, newUser()) }
        return tenant.id
    }

    private fun newUser(): UserId {
        val user =
            UserAccount(UserId.next(ids), IdpUserRef("user_${ids.next()}"), EmailAddress("asha@example.com"), null)
        transactions.write { users.add(user) }
        return user.id
    }

    @SpringBootApplication
    class TestApplication
}
