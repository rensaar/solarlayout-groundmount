package com.rensaar.solarlayout.storage

import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.application.StorageKey
import com.rensaar.solarlayout.testing.SeaweedFsTestStorage
import io.kotest.matchers.longs.shouldBeLessThanOrEqual
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestInstance
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration
import java.time.Instant

/**
 * The adapter against SeaweedFS, the local S3 service (ADR 033): a browser's
 * upload through a presigned URL, the backend's read of it, and the uploads
 * storage refuses.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class S3ObjectStorageTest {
    private lateinit var storage: S3ObjectStorage
    private val http = HttpClient.newHttpClient()
    private val file = "PVObject_=pvModule\r\nEnd of PVObject pvModule\r\n".toByteArray()

    @BeforeAll
    fun start() {
        val properties =
            StorageProperties(
                bucket = SeaweedFsTestStorage.BUCKET,
                region = SeaweedFsTestStorage.REGION,
                endpoint = SeaweedFsTestStorage.endpoint,
                pathStyle = true,
            )
        val configuration = StorageConfiguration()
        storage =
            S3ObjectStorage(configuration.s3Client(properties), configuration.s3Presigner(properties), properties)
    }

    @Test
    fun `a file uploaded through its presigned URL reads back as sent`() {
        val key = StorageKey("tenants/ten_a/equipment/1/module.PAN")

        val upload = storage.presignUpload(key, file.size.toLong())

        put(upload, file) shouldBe OK
        storage.read(key)?.toList() shouldBe file.toList()
        Duration.between(Instant.now(), upload.expiresAt).toMinutes() shouldBeLessThanOrEqual 15
    }

    @Test
    fun `an upload of another size than the one signed is refused`() {
        val key = StorageKey("tenants/ten_a/equipment/2/module.PAN")
        val upload = storage.presignUpload(key, file.size.toLong())

        put(upload, file + file) shouldBe FORBIDDEN
        storage.read(key) shouldBe null
    }

    @Test
    fun `a signature is good for its own key only`() {
        val signed = storage.presignUpload(StorageKey("tenants/ten_a/equipment/3/module.PAN"), file.size.toLong())
        val elsewhere = URI.create(signed.url.toString().replace("/tenants/ten_a/", "/tenants/ten_b/"))

        put(signed.copy(url = elsewhere), file) shouldBe FORBIDDEN
        storage.read(StorageKey("tenants/ten_b/equipment/3/module.PAN")) shouldBe null
    }

    private fun put(
        upload: PresignedUpload,
        body: ByteArray,
    ): Int {
        val request =
            HttpRequest
                .newBuilder(upload.url)
                .apply { upload.headers.forEach(::header) }
                .PUT(HttpRequest.BodyPublishers.ofByteArray(body))
                .build()
        return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode()
    }

    private companion object {
        const val OK = 200
        const val FORBIDDEN = 403
    }
}
