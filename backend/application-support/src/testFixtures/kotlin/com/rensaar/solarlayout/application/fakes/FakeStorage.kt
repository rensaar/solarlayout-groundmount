package com.rensaar.solarlayout.application.fakes

import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.application.PresignedDownload
import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.application.StorageKey
import java.net.URI
import java.time.Instant

/** Storage in memory: an upload is a PUT the test makes with [put]. */
class FakeStorage : ObjectStorage {
    val objects = mutableMapOf<String, ByteArray>()

    fun put(
        key: String,
        bytes: ByteArray,
    ) {
        objects[key] = bytes
    }

    override fun presignUpload(
        key: StorageKey,
        sizeBytes: Long,
    ) = PresignedUpload(
        key,
        URI.create("http://storage.test/${key.value}"),
        emptyMap(),
        Instant.parse("2026-12-14T09:45:00Z"),
    )

    override fun presignDownload(
        key: StorageKey,
        fileName: String,
    ) = PresignedDownload(
        URI.create("http://storage.test/${key.value}"),
        fileName,
        Instant.parse("2026-12-14T09:45:00Z"),
    )

    override fun read(key: StorageKey): ByteArray? = objects[key.value]
}
