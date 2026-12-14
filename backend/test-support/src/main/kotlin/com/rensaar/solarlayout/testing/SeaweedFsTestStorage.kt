package com.rensaar.solarlayout.testing

import org.testcontainers.containers.GenericContainer
import org.testcontainers.containers.wait.strategy.Wait
import org.testcontainers.utility.DockerImageName
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider
import software.amazon.awssdk.regions.Region
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.S3Exception
import java.net.URI
import java.time.Duration
import java.time.Instant

/**
 * SeaweedFS, the local S3 service (ADR 033), for tests of object storage:
 * 1 container for the test JVM, the release that compose.yaml runs, which the
 * build passes as the `seaweedfs.image` system property.
 *
 * SeaweedFS answers HTTP before it has made the bucket that `-bucket` asks
 * for, so [endpoint] returns only once a signed HeadBucket finds the bucket.
 * It also sets the credentials as the system properties that the SDK's
 * default chain reads, as it reads the variables in the app.
 */
object SeaweedFsTestStorage {
    const val BUCKET = "solarlayout-test"
    const val REGION = "us-east-1"
    private const val ACCESS_KEY = "test-access-key"
    private const val SECRET_KEY = "test-secret-key"
    private const val S3_PORT = 8333
    private const val SERVER_ERROR = 500
    private const val BUCKET_TIMEOUT_SECONDS = 30L
    private const val POLL_MILLIS = 100L
    private val BUCKET_TIMEOUT: Duration = Duration.ofSeconds(BUCKET_TIMEOUT_SECONDS)
    private val POLL: Duration = Duration.ofMillis(POLL_MILLIS)

    /** The S3 endpoint, once the bucket exists. */
    val endpoint: String by lazy(::start)

    private fun start(): String {
        val container =
            GenericContainer(DockerImageName.parse(System.getProperty("seaweedfs.image")))
                .withEnv("AWS_ACCESS_KEY_ID", ACCESS_KEY)
                .withEnv("AWS_SECRET_ACCESS_KEY", SECRET_KEY)
                .withCommand("mini", "-dir=/data", "-bucket=$BUCKET")
                .withExposedPorts(S3_PORT)
                .waitingFor(Wait.forHttp("/").forPort(S3_PORT).forStatusCodeMatching { it < SERVER_ERROR })
        container.start()
        System.setProperty("aws.accessKeyId", ACCESS_KEY)
        System.setProperty("aws.secretAccessKey", SECRET_KEY)
        return "http://${container.host}:${container.getMappedPort(S3_PORT)}".also(::awaitBucket)
    }

    private fun awaitBucket(endpoint: String) {
        val deadline = Instant.now() + BUCKET_TIMEOUT
        S3Client
            .builder()
            .region(Region.of(REGION))
            .endpointOverride(URI.create(endpoint))
            .forcePathStyle(true)
            .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(ACCESS_KEY, SECRET_KEY)))
            .build()
            .use { client ->
                while (!client.hasBucket()) {
                    check(Instant.now().isBefore(deadline)) { "SeaweedFS made no bucket $BUCKET in $BUCKET_TIMEOUT" }
                    Thread.sleep(POLL)
                }
            }
    }

    private fun S3Client.hasBucket(): Boolean =
        try {
            headBucket { it.bucket(BUCKET) }
            true
        } catch (_: S3Exception) {
            false
        }
}
