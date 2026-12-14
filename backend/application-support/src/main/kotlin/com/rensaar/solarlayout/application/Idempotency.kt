package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.UserId
import java.time.Duration
import java.time.Instant

/**
 * The first response to a create sent with an Idempotency-Key, kept so that
 * a retry gets it again (ADR 031). [body] is the response's text.
 */
data class StoredResponse(
    val status: Int,
    val contentType: String?,
    val location: String?,
    val etag: String?,
    val body: String,
)

/** What a claim on an Idempotency-Key finds. */
sealed interface IdempotencyClaim {
    /** The key is new, or its record expired: the request may run. */
    data object Claimed : IdempotencyClaim

    /** The same request finished before: send [response] again. */
    data class Replay(
        val response: StoredResponse,
    ) : IdempotencyClaim

    /** The same key's first request has not finished. */
    data object InUse : IdempotencyClaim

    /** The key was sent before with a different request. */
    data object Reused : IdempotencyClaim
}

/**
 * The Idempotency-Key records of the tenant in scope (`@TenantId`), each
 * user's keys apart from every other user's: a colleague's key never replays
 * a response to someone else. Each call runs in a write transaction of the
 * caller's.
 */
interface IdempotencyStore {
    /**
     * Claims [key] for the request with [fingerprint], [by] a user [at] a
     * time. A record older than [TTL] counts as absent. Fails with
     * [DuplicateKey] when a concurrent request claims the same key first.
     */
    fun claim(
        key: String,
        fingerprint: String,
        by: UserId,
        at: Instant,
    ): IdempotencyClaim

    /** Keeps [response] as the answer to the request [by] a user sent with [key]. */
    fun complete(
        key: String,
        by: UserId,
        response: StoredResponse,
    )

    /** Forgets [by]'s [key], so that the client can retry with it: its request failed on the server. */
    fun release(
        key: String,
        by: UserId,
    )

    companion object {
        val TTL: Duration = Duration.ofHours(24)
    }
}
