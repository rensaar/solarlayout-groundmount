// The site context's domain: the land available to a project, its revisions,
// and the drafts they come from (docs/domain/site/model.md).
plugins {
    id("solarlayout.domain")
}

dependencies {
    // The only library a domain may use besides the shared kernel (ADR 041).
    // It measures behind the domain's own types, so it is not part of its API.
    implementation(libs.jts.core)

    testFixturesImplementation(libs.jts.core)

    // An independent check of our own projection.
    testImplementation(libs.proj4j)
}

tasks.test {
    // The sample files (fixtures/README.md).
    systemProperty("fixtures.dir", rootDir.resolve("../fixtures/public").absolutePath)
    inputs.dir(rootDir.resolve("../fixtures/public/kml"))
}
