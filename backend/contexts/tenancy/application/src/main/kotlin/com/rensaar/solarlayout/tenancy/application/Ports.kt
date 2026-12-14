package com.rensaar.solarlayout.tenancy.application

import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.UserId
import com.rensaar.solarlayout.tenancy.domain.IdpOrganization
import com.rensaar.solarlayout.tenancy.domain.IdpOrganizationRef
import com.rensaar.solarlayout.tenancy.domain.IdpUser
import com.rensaar.solarlayout.tenancy.domain.IdpUserRef
import com.rensaar.solarlayout.tenancy.domain.Invitation
import com.rensaar.solarlayout.tenancy.domain.Membership
import com.rensaar.solarlayout.tenancy.domain.Tenant
import com.rensaar.solarlayout.tenancy.domain.UserAccount

/** Tenants, a global table: found before any tenant is in scope (ADR 028). */
interface TenantRepository {
    fun findById(id: TenantId): Tenant?

    fun findByIdpRef(ref: IdpOrganizationRef): Tenant?

    fun add(
        tenant: Tenant,
        createdBy: UserId,
    )
}

/** Users, a global table: 1 user can belong to several tenants. */
interface UserAccountRepository {
    fun findById(id: UserId): UserAccount?

    fun findByIdpRef(ref: IdpUserRef): UserAccount?

    fun add(user: UserAccount)
}

/** Memberships of the tenant in scope (`@TenantId`). */
interface MembershipRepository {
    fun find(userId: UserId): Membership?

    fun add(
        membership: Membership,
        createdBy: UserId,
    )
}

/**
 * The identity provider, Clerk, which owns names, emails, memberships and
 * roles (ADR 009). A change goes there; the local copy follows.
 */
interface IdentityProviderPort {
    fun user(ref: IdpUserRef): IdpUser

    fun organization(ref: IdpOrganizationRef): IdpOrganization

    fun invite(
        organization: IdpOrganizationRef,
        invitation: Invitation,
        inviter: IdpUserRef,
    )
}
