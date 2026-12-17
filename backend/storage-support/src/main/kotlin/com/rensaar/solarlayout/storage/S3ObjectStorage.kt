package com.rensaar.solarlayout.storage

import com.rensaar.solarlayout.application.ObjectStorage
import com.rensaar.solarlayout.application.PresignedDownload
import com.rensaar.solarlayout.application.PresignedUpload
import com.rensaar.solarlayout.application.StorageKey
import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import software.amazon.awssdk.core.sync.ResponseTransformer
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.S3Configuration
import software.amazon.awssdk.services.s3.model.NoSuchKeyException
import software.amazon.awssdk.services.s3.presigner.S3Presigner
import java.net.URI
import java.net.URLEncoder
import java.time.Duration

/** An upload or a download URL is valid for 15 minutes (ADR 033). */
private const val URL_TTL_MINUTES = 15L

/**
 * Where files are kept. [endpoint] is set only for a service other than
 * Amazon S3, such as SeaweedFS locally, which also needs [pathStyle]. The
 * credentials come from the AWS SDK's default chain: locally the
 * `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` variables, never a file
 * (CLAUDE.md, "Secrets").
 */
@ConfigurationProperties("solarlayout.storage")
data class StorageProperties(
    val bucket: String,
    val region: String,
    val endpoint: String? = null,
    val pathStyle: Boolean = false,
    /** How long an upload URL stays valid (ADR 033). */
    val uploadTtl: Duration = Duration.ofMinutes(URL_TTL_MINUTES),
    /** How long a download URL stays valid. */
    val downloadTtl: Duration = Duration.ofMinutes(URL_TTL_MINUTES),
) {
    val endpointUri: URI? get() = endpoint?.takeIf { it.isNotBlank() }?.let(URI::create)
}

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(StorageProperties::class)
class StorageConfiguration {
    @Bean(destroyMethod = "close")
    fun s3Client(properties: StorageProperties): S3Client =
        S3Client
            .builder()
            .region(Region.of(properties.region))
            .forcePathStyle(properties.pathStyle)
            .apply { properties.endpointUri?.let(::endpointOverride) }
            .build()

    @Bean(destroyMethod = "close")
    fun s3Presigner(properties: StorageProperties): S3Presigner =
        S3Presigner
            .builder()
            .region(Region.of(properties.region))
            .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(properties.pathStyle).build())
            .apply { properties.endpointUri?.let(::endpointOverride) }
            .build()
}

/**
 * The object storage port on S3. An upload URL signs the exact size in, so
 * storage refuses a body of any other size, and is valid for 1 key only.
 */
@Component
class S3ObjectStorage(
    private val client: S3Client,
    private val presigner: S3Presigner,
    private val properties: StorageProperties,
) : ObjectStorage {
    override fun presignUpload(
        key: StorageKey,
        sizeBytes: Long,
    ): PresignedUpload {
        require(sizeBytes > 0) { "An upload holds at least 1 byte" }
        val presigned =
            presigner.presignPutObject { request ->
                request
                    .signatureDuration(properties.uploadTtl)
                    .putObjectRequest { it.bucket(properties.bucket).key(key.value).contentLength(sizeBytes) }
            }
        // The browser sets Host and Content-Length from the URL and the body.
        val headers =
            presigned
                .signedHeaders()
                .filterKeys { it.lowercase() !in SET_BY_CLIENT }
                .mapValues { (_, values) -> values.joinToString(",") }
        return PresignedUpload(key, presigned.url().toURI(), headers, presigned.expiration())
    }

    override fun presignDownload(
        key: StorageKey,
        fileName: String,
    ): PresignedDownload {
        val presigned =
            presigner.presignGetObject { request ->
                request
                    .signatureDuration(properties.downloadTtl)
                    .getObjectRequest {
                        it
                            .bucket(properties.bucket)
                            .key(key.value)
                            .responseContentDisposition(attachment(fileName))
                    }
            }
        return PresignedDownload(presigned.url().toURI(), fileName, presigned.expiration())
    }

    /** The header that names a download, in the form that carries any letter (RFC 6266). */
    private fun attachment(fileName: String): String {
        val encoded = URLEncoder.encode(fileName, Charsets.UTF_8).replace("+", "%20").replace("*", "%2A")
        return "attachment; filename*=UTF-8''$encoded"
    }

    override fun read(key: StorageKey): ByteArray? =
        try {
            client
                .getObject({ it.bucket(properties.bucket).key(key.value) }, ResponseTransformer.toBytes())
                .asByteArray()
        } catch (_: NoSuchKeyException) {
            null
        }

    private companion object {
        val SET_BY_CLIENT = setOf("host", "content-length")
    }
}
