package com.rensaar.solarlayout.sharedkernel

/**
 * A permission a use case can require. Code checks permissions, never roles
 * (ADR 012). The name is the form the API shows, such as `member:invite`.
 */
enum class Permission(
    val code: String,
) {
    /** Invite a person to join the tenant. */
    MEMBER_INVITE("member:invite"),

    /** See the tenant's projects. */
    PROJECT_READ("project:read"),

    /** Create a project. */
    PROJECT_CREATE("project:create"),

    /** Change a project's name, description, notes or capacity. */
    PROJECT_UPDATE("project:update"),

    /** See the equipment catalog: global items and the tenant's own (ADR 032). */
    EQUIPMENT_READ("equipment:read"),

    /** Import, revise, copy and archive the tenant's own equipment (ADR 032). */
    EQUIPMENT_MANAGE("equipment:manage"),
}

/**
 * A person's role in 1 tenant, held as a Clerk organisation role (ADR 027).
 * Only Clerk's built-in roles are used (ADR 034): any other role in a token
 * is refused. Only the tenancy context turns a role into permissions;
 * nothing else decides by role.
 */
enum class TenantRole(
    val code: String,
) {
    ADMIN("admin"),
    MEMBER("member"),
    ;

    companion object {
        /** The role with this code, or null when the identity provider sends one the platform does not know. */
        fun ofCode(code: String): TenantRole? = entries.firstOrNull { it.code == code }
    }
}
