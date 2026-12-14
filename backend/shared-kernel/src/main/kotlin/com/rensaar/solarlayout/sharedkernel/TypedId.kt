package com.rensaar.solarlayout.sharedkernel

import java.util.UUID

/**
 * An ID of 1 type. Each type is its own value class, so passing a user ID
 * where a tenant ID is expected does not compile. The UUID is stored as a
 * Postgres `uuid`; outside the process the ID appears only as a TypeID.
 */
interface TypedId {
    val uuid: UUID
}

/** The companion of a typed ID class: its TypeID prefix, parsing and creation. */
abstract class TypedIdKind<T : TypedId>(
    val prefix: String,
    private val wrap: (UUID) -> T,
) {
    init {
        TypeId.requireValidPrefix(prefix)
    }

    /** Wraps a stored UUID. */
    fun of(uuid: UUID): T = wrap(uuid)

    /** Reads a TypeID; fails with [InvalidTypeIdException] unless it has this prefix. */
    fun parse(text: String): T = wrap(TypeId.decode(prefix, text))

    /** A new ID from [ids]. */
    fun next(ids: IdGenerator): T = wrap(ids.next())

    /** The TypeID text of [id]. */
    fun format(id: T): String = TypeId.encode(prefix, id.uuid)
}

/** A tenant: 1 customer organisation (ADR 010). */
@JvmInline
value class TenantId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<TenantId>("ten", ::TenantId)
}

/** A user of the platform (ADR 010). */
@JvmInline
value class UserId(
    override val uuid: UUID,
) : TypedId {
    override fun toString(): String = format(this)

    companion object : TypedIdKind<UserId>("usr", ::UserId)
}
