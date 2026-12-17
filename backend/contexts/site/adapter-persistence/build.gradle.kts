// The site context's tables, tenant-owned except for the default setbacks
// (ADR 030). Shapes are PostGIS geometry in WGS 84 (ADR 041).
plugins {
    id("solarlayout.adapter-persistence")
}

dependencies {
    implementation(project(":site-application"))
    implementation(libs.hibernate.spatial)
    implementation(libs.jts.core)
    // Hibernate writes the JSON columns with it.
    runtimeOnly(libs.spring.boot.starter.jackson)
    testImplementation(testFixtures(project(":site-domain")))
}
