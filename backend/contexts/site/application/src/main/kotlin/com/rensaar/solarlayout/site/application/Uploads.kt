package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.application.StoragePrefix
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import com.rensaar.solarlayout.site.domain.OriginalFile
import java.security.MessageDigest

/**
 * The largest land file accepted, in [bytes]. It is a setting of the
 * platform, not a domain rule (Q52): what 1 GB of memory carries through a
 * whole import (issue 231), while the largest sample file is under 0.5 MB.
 */
data class LandFileLimit(
    val bytes: Long,
) {
    init {
        require(bytes > 0) { "A land file limit is more than 0 bytes" }
    }
}

/** The most characters of a file name. */
const val FILE_NAME_MAX = 255

/** The part of a tenant's storage that holds its land files. */
private const val AREA = "sites"

/** Starts an upload of a land file: a URL for 1 PUT of the file (ADR 033). */
class StartLandFileUpload(
    private val storage: ObjectStorage,
    private val ports: CommonPorts,
    private val limit: LandFileLimit,
) : UseCase<StartLandFileUpload.Command, PresignedUpload>(Access.Requires(Permission.SITE_MANAGE)) {
    /** A file named [fileName] of exactly [sizeBytes] bytes. */
    data class Command(
        val fileName: String,
        val sizeBytes: Long,
    )

    override fun execute(
        actor: Actor,
        command: Command,
    ): PresignedUpload {
        val v = Violations()
        val name = v.requiredText("fileName", command.fileName, FILE_NAME_MAX)
        when {
            command.sizeBytes <= 0 -> v.add("sizeBytes", ViolationCode.NOT_POSITIVE)
            command.sizeBytes > limit.bytes -> v.add("sizeBytes", ViolationCode.TOO_LARGE, limit.bytes)
        }
        v.throwIfAny()
        val key = StorageKey.under(StoragePrefix.Tenant(actor.tenantId), AREA, ports.ids.next().toString(), name)
        return storage.presignUpload(key, command.sizeBytes)
    }
}

/** Reads the uploads that an import names, and finds them again later. */
class LandFiles(
    private val storage: ObjectStorage,
    private val reader: LandFileReader,
) {
    /** What an upload holds, and the record of its file. */
    data class Uploaded(
        val key: StorageKey,
        val file: OriginalFile,
        val contents: LandFileContents,
    )

    /**
     * Reads the upload at [key], which the actor calls [name]. Fails with
     * [UnreadableLandFile] when the key is not 1 of the tenant's land files,
     * holds nothing, or holds no land file.
     */
    fun read(
        actor: Actor,
        key: StorageKey,
        name: String,
    ): Uploaded {
        val own = key.value.startsWith("${StoragePrefix.Tenant(actor.tenantId).value}$AREA/")
        val bytes = (if (own) storage.read(key) else null) ?: throw UnreadableLandFile.NotFound(key.value)
        val contents = reader.read(bytes)
        val type = contents.type.name.lowercase()
        return Uploaded(key, OriginalFile(name, sha256(bytes), bytes.size.toLong(), type), contents)
    }

    fun download(
        key: StorageKey,
        name: String,
    ) = storage.presignDownload(key, name)

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}

/** The land file limit, for those who may upload: the app shows it before an upload. */
class GetLandFileLimits(
    private val limit: LandFileLimit,
) : UseCase<Unit, LandFileLimit>(Access.Requires(Permission.SITE_MANAGE)) {
    override fun execute(
        actor: Actor,
        command: Unit,
    ): LandFileLimit = limit
}
