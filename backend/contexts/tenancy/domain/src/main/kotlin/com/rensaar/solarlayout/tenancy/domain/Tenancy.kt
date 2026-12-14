package com.rensaar.solarlayout.tenancy.domain

import com.rensaar.solarlayout.sharedkernel.TenantId
import com.rensaar.solarlayout.sharedkernel.TenantRole
import com.rensaar.solarlayout.sharedkernel.UserId
import java.time.Instant

/**
 * A tenant: 1 customer organisation, mapped to its Clerk organisation. The
 * platform keeps a read-only copy; Clerk owns the name (ADR 009).
 */
data class Tenant(
    val id: TenantId,
    val idpRef: IdpOrganizationRef,
    val name: String,
    val createdAt: Instant,
)

/** A user of the platform, mapped to their Clerk user. Clerk owns the email and name. */
data class UserAccount(
    val id: UserId,
    val idpRef: IdpUserRef,
    val email: EmailAddress,
    val name: String?,
)

/** A user's membership of 1 tenant, with their role there. */
data class Membership(
    val tenantId: TenantId,
    val userId: UserId,
    val role: TenantRole,
)

/** The profile of a user at the identity provider. */
data class IdpUser(
    val ref: IdpUserRef,
    val email: EmailAddress,
    val name: String?,
)

/** The profile of an organisation at the identity provider. */
data class IdpOrganization(
    val ref: IdpOrganizationRef,
    val name: String,
)

/**
 * An invitation to join a tenant. Invitations exist in the model and stay off
 * behind a feature switch until the product turns them on.
 */
data class Invitation(
    val email: EmailAddress,
    val role: TenantRole,
)
