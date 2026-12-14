// Verifies Clerk session tokens and gives each request its actor (ADR 027).
plugins {
    id("solarlayout.adapter")
}

dependencies {
    implementation(project(":tenancy-application"))
    implementation(project(":web-support"))
    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.security.oauth2.resource.server)
    testImplementation(project(":test-support"))
    testImplementation(libs.spring.boot.starter.webmvc.test)
    testImplementation(libs.spring.boot.starter.security.test)
}
