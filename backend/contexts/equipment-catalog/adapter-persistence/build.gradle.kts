// The equipment catalog in Postgres: global and tenant tables for each kind (ADR 032).
plugins {
    id("solarlayout.adapter-persistence")
}

dependencies {
    implementation(project(":equipment-catalog-application"))
    testImplementation(testFixtures(project(":equipment-catalog-domain")))
}
