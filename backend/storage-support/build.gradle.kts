// Object storage on S3 through the AWS SDK for Java 2, behind the
// application's ObjectStorage port (ADR 033). Locally and in its test the
// S3 service is SeaweedFS.
plugins {
    id("solarlayout.adapter")
}

dependencies {
    api(project(":application-support"))
    implementation(platform(libs.aws.sdk.bom))
    implementation(libs.aws.s3)
    implementation(libs.spring.boot)
    testImplementation(project(":test-support"))
}

tasks.test {
    // The same SeaweedFS release as compose.yaml.
    systemProperty("seaweedfs.image", "chrislusf/seaweedfs:${libs.versions.seaweedfs.get()}")
}
