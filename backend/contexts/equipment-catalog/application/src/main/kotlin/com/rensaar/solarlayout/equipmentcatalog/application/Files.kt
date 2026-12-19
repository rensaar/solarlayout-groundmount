package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.application.Access
import com.rensaar.solarlayout.application.Actor
import com.rensaar.solarlayout.application.CommonPorts
import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.application.UseCase
import com.rensaar.solarlayout.equipmentcatalog.domain.SourceFile
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import com.rensaar.solarlayout.sharedkernel.Violations
import java.security.MessageDigest

/** The largest equipment file accepted: 256 KiB, many times the largest PAN or OND file seen. */
const val MAX_FILE_BYTES = 256L * 1024

/** The most characters of a file name. */
const val FILE_NAME_MAX = 255

/** An upload to read, by the key its upload gave and the name the person chose. */
class FileImport private constructor(
    val key: String,
    val fileName: String,
) {
    companion object {
        fun of(
            key: String,
            fileName: String,
        ): FileImport {
            val v = Violations()
            val name = v.requiredText("fileName", fileName, FILE_NAME_MAX)
            if (runCatching { StorageKey(key) }.isFailure) v.add("key", ViolationCode.INVALID)
            v.throwIfAny()
            return FileImport(key, name)
        }
    }
}

/** Starts an upload of an equipment file to [catalog]: a URL for 1 PUT of the file (ADR 033). */
class StartUpload(
    private val catalog: Catalog,
    private val storage: ObjectStorage,
    private val ports: CommonPorts,
) : UseCase<StartUpload.Command, PresignedUpload>(catalog.writeAccess) {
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
            command.sizeBytes > MAX_FILE_BYTES -> v.add("sizeBytes", ViolationCode.TOO_LARGE, MAX_FILE_BYTES)
        }
        v.throwIfAny()
        val key = StorageKey.under(catalog.prefix(actor), "equipment", ports.ids.next().toString(), name)
        return storage.presignUpload(key, command.sizeBytes)
    }
}

/** The largest file accepted, in bytes: the app shows it before an upload. */
class GetFileLimit : UseCase<Unit, Long>(Access.Requires(Permission.EQUIPMENT_READ)) {
    override fun execute(
        actor: Actor,
        command: Unit,
    ): Long = MAX_FILE_BYTES
}

/** Reads the uploads an import names, from the importing actor's own part of storage. */
class EquipmentFiles(
    private val storage: ObjectStorage,
    private val reader: SpecFileReader,
) {
    /**
     * The spec of kind [kind] in the file [import] names, and the file's
     * record. Fails with [UnreadableSpecFile] when the key is outside
     * [catalog]'s part of storage for [actor], holds nothing, or gives no spec.
     */
    fun <S> read(
        kind: EquipmentKind<*, S>,
        catalog: Catalog,
        actor: Actor,
        import: FileImport,
    ): Pair<S, SourceFile> {
        val key = StorageKey(import.key)
        if (!key.isUnder(catalog.prefix(actor))) throw UnreadableSpecFile.NotFound(import.key)
        val bytes = storage.read(key) ?: throw UnreadableSpecFile.NotFound(import.key)
        val spec = kind.read(reader, bytes)
        return spec to SourceFile(key.value, import.fileName, bytes.size.toLong(), sha256(bytes))
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }
}
