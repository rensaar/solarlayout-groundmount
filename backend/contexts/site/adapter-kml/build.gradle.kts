// KML and KMZ files, read into a site's draft behind the application's
// LandFileReader. It uses the JDK's streaming XML reader and no library.
// Tested against the sample files in fixtures/public.
plugins {
    id("solarlayout.adapter")
}

dependencies {
    implementation(project(":site-application"))
    implementation(libs.spring.boot)
    implementation(libs.slf4j.api)
    testImplementation(libs.spring.boot.starter.jackson)
    testImplementation(testFixtures(project(":site-domain")))
}

tasks.test {
    // The sample files and their expected values (fixtures/README.md).
    systemProperty("fixtures.dir", rootDir.resolve("../fixtures/public").absolutePath)
    inputs.dir(rootDir.resolve("../fixtures/public/kml"))
    inputs.file(rootDir.resolve("../fixtures/public/expected.json"))
}
