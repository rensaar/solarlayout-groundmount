package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.DuplicateKey
import com.rensaar.solarlayout.application.EventLog
import com.rensaar.solarlayout.application.RecordedEvent
import com.rensaar.solarlayout.application.TenantScope
import com.rensaar.solarlayout.application.Transactions
import com.rensaar.solarlayout.sharedkernel.IdGenerator
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.sharedkernel.UtcClock
import com.rensaar.solarlayout.sharedkernel.UuidV7Generator
import com.rensaar.solarlayout.tenancy.domain.EmailAddress
import com.rensaar.solarlayout.tenancy.domain.IdpOrganization
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUser
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Invitation
import com.rensaar.solarlayout.tenancy.domain.Membership
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount
import java.time.Instant

val NOW: Instant = Instant.parse("2026-12-14T09:30:00Z")
val clock = UtcClock { NOW }
val ids: IdGenerator = UuidV7Generator(clock)

/** Runs each block at once; counts writes so tests can see what was written. */
class FakeTransactions : Transactions {
    var writes = 0

    override fun <T> write(block: () -> T): T = block().also { writes++ }

    override fun <T> read(block: () -> T): T = block()
}

/** Remembers the tenant in scope, as the persistence adapter's holder does. */
class FakeTenantScope : TenantScope {
    var current: TenantId? = null

    override fun <T> runAs(
        tenantId: TenantId,
        block: () -> T,
    ): T {
        val previous = current
        current = tenantId
        try {
            return block()
        } finally {
            current = previous
        }
    }
}

class FakeEventLog : EventLog {
    val recorded = mutableListOf<RecordedEvent>()

    override fun record(event: RecordedEvent) {
        recorded += event
    }
}

class FakeUsers : UserAccountRepository {
    val rows = mutableListOf<UserAccount>()

    /** A user a concurrent request adds just before this one's insert. */
    var concurrentlyAdded: UserAccount? = null

    override fun findById(id: UserId) = rows.firstOrNull { it.id == id }

    override fun findByIdpRef(ref: IdpUserRef) = rows.firstOrNull { it.idpRef == ref }

    override fun add(user: UserAccount) {
        concurrentlyAdded?.let {
            rows += it
            throw DuplicateKey(IllegalStateException("user_account_idp_ref_key"))
        }
        rows += user
    }
}

class FakeTenants : TenantRepository {
    val rows = mutableListOf<Tenant>()

    override fun findById(id: TenantId) = rows.firstOrNull { it.id == id }

    override fun findByIdpRef(ref: IdpOrganizationRef) = rows.firstOrNull { it.idpRef == ref }

    override fun add(
        tenant: Tenant,
        createdBy: UserId,
    ) {
        rows += tenant
    }
}

/** Sees only the memberships of the tenant in [scope], as the @TenantId filter does. */
class FakeMemberships(
    private val scope: FakeTenantScope,
) : MembershipRepository {
    val rows = mutableListOf<Membership>()

    override fun find(userId: UserId) = rows.firstOrNull { it.tenantId == scope.current && it.userId == userId }

    override fun add(
        membership: Membership,
        createdBy: UserId,
    ) {
        check(membership.tenantId == scope.current) { "A membership written outside its tenant's scope" }
        rows += membership
    }
}

class FakeIdentityProvider : IdentityProviderPort {
    val users = mutableMapOf<IdpUserRef, IdpUser>()
    val organizations = mutableMapOf<IdpOrganizationRef, IdpOrganization>()
    val invitations = mutableListOf<Triple<IdpOrganizationRef, Invitation, IdpUserRef>>()

    override fun user(ref: IdpUserRef) = checkNotNull(users[ref]) { "Clerk has no user $ref" }

    override fun organization(ref: IdpOrganizationRef) = checkNotNull(organizations[ref]) { "Clerk has no org $ref" }

    override fun invite(
        organization: IdpOrganizationRef,
        invitation: Invitation,
        inviter: IdpUserRef,
    ) {
        invitations += Triple(organization, invitation, inviter)
    }

    fun knows(
        user: IdpUserRef,
        email: String,
        name: String?,
    ) = apply { users[user] = IdpUser(user, EmailAddress(email), name) }

    fun knows(
        organization: IdpOrganizationRef,
        name: String,
    ) = apply { organizations[organization] = IdpOrganization(organization, name) }
}

fun actor(
    role: TenantRole = TenantRole.ADMIN,
    permissions: Set<Permission> = emptySet(),
    staff: Boolean = false,
    tenantId: TenantId = TenantId.next(ids),
    userId: UserId = UserId.next(ids),
) = Actor(tenantId, userId, role, permissions, staff)
