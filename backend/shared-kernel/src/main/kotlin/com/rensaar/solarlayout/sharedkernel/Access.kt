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

    /** Change a project's name, description, notes or contract. */
    PROJECT_UPDATE("project:update"),

    /** Archive a project: it becomes read only, with its site (ADR 046). */
    PROJECT_ARCHIVE("project:archive"),

    /** Restore an archived project (ADR 046). */
    PROJECT_RESTORE("project:restore"),

    /** Delete an archived project, which its users cannot undo (ADR 046). */
    PROJECT_DELETE("project:delete"),

    /** See the equipment catalog: global items and the tenant's own (ADR 032). */
    EQUIPMENT_READ("equipment:read"),

    /** Import, revise, copy and archive the tenant's own equipment (ADR 032). */
    EQUIPMENT_MANAGE("equipment:manage"),

    /** See a project's site, its revisions and its imports. */
    SITE_READ("site:read"),

    /** Import, review and confirm land for a project's site. */
    SITE_MANAGE("site:manage"),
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
