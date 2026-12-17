package com.rensaar.solarlayout.application

import com.rensaar.solarlayout.sharedkernel.TenantId
import java.net.URI
import java.time.Instant

/**
 * Files in object storage, under keys (ADR 033). A browser uploads straight to
 * storage through a presigned URL; the backend only signs it, then reads the
 * file when an import names its key.
 */
interface ObjectStorage {
    /** A URL that accepts 1 PUT of exactly [sizeBytes] bytes at [key], for a limited time. */
    fun presignUpload(
        key: StorageKey,
        sizeBytes: Long,
    ): PresignedUpload

    /** A URL that downloads the file at [key] under the name [fileName], for a limited time. */
    fun presignDownload(
        key: StorageKey,
        fileName: String,
    ): PresignedDownload

    /** The bytes at [key], or null when nothing is there. */
    fun read(key: StorageKey): ByteArray?
}

/**
 * An upload the client sends itself: a PUT to [url] with [headers] and the
 * file as the body, before [expiresAt].
 */
data class PresignedUpload(
    val key: StorageKey,
    val url: URI,
    val headers: Map<String, String>,
    val expiresAt: Instant,
)

/** A download the client makes itself: a GET of [url], before [expiresAt]. */
data class PresignedDownload(
    val url: URI,
    val fileName: String,
    val expiresAt: Instant,
)

/**
 * Where a file sits in object storage. Each tenant's files sit under its own
 * prefix and platform staff's under `global/`, so a key shows whose file it is
 * (ADR 033).
 */
@JvmInline
value class StorageKey(
    val value: String,
) {
    init {
        require(PATTERN.matches(value)) { "Not a storage key: $value" }
    }

    /** True when the key sits under [prefix]. */
    fun isUnder(prefix: StoragePrefix) = value.startsWith(prefix.value)

    override fun toString() = value

    companion object {
        // Path segments of letters, digits, '.', '_' and '-', none of them "." or "..".
        private val PATTERN = Regex("""^(?!.*(^|/)\.{1,2}(/|$))[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$""")

        /** The key for a new file named [name] under [prefix], kept apart from others by [unique]. */
        fun under(
            prefix: StoragePrefix,
            area: String,
            unique: String,
            name: String,
        ): StorageKey {
            val safeName =
                name
                    .replace(UNSAFE, "_")
                    .trim('.', '_')
                    .ifEmpty { "file" }
                    .take(NAME_MAX)
            return StorageKey("${prefix.value}$area/$unique/$safeName")
        }

        private val UNSAFE = Regex("[^A-Za-z0-9._-]+")
        private const val NAME_MAX = 120
    }
}

/** The part of storage a caller writes to: a tenant's own, or the global one for staff. */
sealed class StoragePrefix(
    val value: String,
) {
    data object Global : StoragePrefix("global/")

    class Tenant(
        tenantId: TenantId,
    ) : StoragePrefix("tenants/$tenantId/")
}
