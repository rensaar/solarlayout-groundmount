// PVsyst's PAN and OND files, read into the catalog's specs behind the
// application's SpecFileReader (ADR 032). Tested against the recorded sample
// files in fixtures/public.
plugins {
    id("solarlayout.adapter")
}

dependencies {
    implementation(project(":equipment-catalog-application"))
    implementation(libs.spring.boot)
    testImplementation(libs.spring.boot.starter.jackson)
}

tasks.test {
    // The sample files and their expected values (fixtures/README.md).
    systemProperty("fixtures.dir", rootDir.resolve("../fixtures/public").absolutePath)
}
