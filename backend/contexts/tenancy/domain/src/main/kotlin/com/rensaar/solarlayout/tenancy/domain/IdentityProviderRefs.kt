package com.rensaar.solarlayout.tenancy.domain

/**
 * A user's ID at the identity provider, Clerk (`user_…`). The platform maps it
 * once to its own [com.rensaar.solarlayout.sharedkernel.UserId] (ADR 010).
 */
@JvmInline
value class IdpUserRef(
    val value: String,
) {
    init {
        require(value.startsWith("user_") && value.length > PREFIX_LENGTH) { "Not a Clerk user ID: $value" }
    }

    override fun toString() = value

    private companion object {
        const val PREFIX_LENGTH = 5
    }
}

/**
 * An organisation's ID at the identity provider, Clerk (`org_…`). The platform
 * maps it once to its own [com.rensaar.solarlayout.sharedkernel.TenantId].
 */
@JvmInline
value class IdpOrganizationRef(
    val value: String,
) {
    init {
        require(value.startsWith("org_") && value.length > PREFIX_LENGTH) { "Not a Clerk organisation ID: $value" }
    }

    override fun toString() = value

    private companion object {
        const val PREFIX_LENGTH = 4
    }
}

/** An email address, as the identity provider verified it. */
@JvmInline
value class EmailAddress(
    val value: String,
) {
    init {
        require(PATTERN.matches(value)) { "Not an email address" }
    }

    override fun toString() = value

    private companion object {
        // 1 @, something on each side, a dot in the domain, no spaces.
        val PATTERN = Regex("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")
    }
}
