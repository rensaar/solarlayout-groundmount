package com.rensaar.solarlayout.sharedkernel

/**
 * The kinds of broken input rule, shared by every context so that a client
 * sees 1 set of codes whichever layer finds the error (ADR 031). The API
 * shows [code]; the problem catalog holds the text of each.
 */
enum class ViolationCode(
    val code: String,
) {
    /** A required value is missing. */
    REQUIRED("required"),

    /** A required text holds only spaces. */
    BLANK("blank"),

    /** A text is longer than its limit. */
    TOO_LONG("too-long"),

    /** A quantity is 0 or less where it must be more than 0. */
    NOT_POSITIVE("not-positive"),

    /** A size is over its limit, such as a file's bytes. */
    TOO_LARGE("too-large"),

    /** A list has fewer items than it needs. */
    TOO_FEW("too-few"),

    /** A list has more items than its limit. */
    TOO_MANY("too-many"),

    /** A value is not one the field accepts, such as a number out of range or an unknown cursor. */
    INVALID("invalid"),
}

/** 1 broken rule about 1 input [field], named as the API names it. [limit] is the bound a rule names, if any. */
data class Violation(
    val field: String,
    val code: ViolationCode,
    val limit: Long? = null,
)

/** Input that breaks 1 or more rules, all found at once. The API answers 422 with each violation. */
class InvalidInput(
    val violations: List<Violation>,
) : RuntimeException("Invalid input: ${violations.joinToString { "${it.field} ${it.code.code}" }}") {
    init {
        require(violations.isNotEmpty()) { "Invalid input needs at least 1 violation" }
    }
}

/** Collects violations, then fails once with all of them. */
class Violations {
    private val found = mutableListOf<Violation>()

    fun add(
        field: String,
        code: ViolationCode,
        limit: Long? = null,
    ) {
        found += Violation(field, code, limit)
    }

    /** A text of at most [max] characters, or null when it is absent or empty after trimming. */
    fun optionalText(
        field: String,
        value: String?,
        max: Int,
    ): String? {
        val text = value?.trim()?.ifEmpty { null } ?: return null
        if (text.length > max) add(field, ViolationCode.TOO_LONG, max.toLong())
        return text
    }

    /** A text of 1 to [max] characters after trimming. */
    fun requiredText(
        field: String,
        value: String,
        max: Int,
    ): String {
        val text = value.trim()
        when {
            text.isEmpty() -> add(field, ViolationCode.BLANK)
            text.length > max -> add(field, ViolationCode.TOO_LONG, max.toLong())
        }
        return text
    }

    /**
     * What [make] returns, or null when it fails: its violations join these,
     * each named as a field of [part] when it is given.
     */
    fun <T> of(
        part: String? = null,
        make: () -> T,
    ): T? =
        try {
            make()
        } catch (e: InvalidInput) {
            found += e.violations.map { if (part == null) it else it.copy(field = "$part.${it.field}") }
            null
        }

    /** Fails with every violation found, if there is 1. */
    fun throwIfAny() {
        if (found.isNotEmpty()) throw InvalidInput(found.toList())
    }
}
