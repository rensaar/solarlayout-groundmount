// Clerk's Backend API, through its Java SDK, behind the tenancy context's
// IdentityProviderPort. Tested against WireMock, never the real Clerk.
plugins {
    id("solarlayout.adapter")
}

dependencies {
    implementation(project(":tenancy-application"))
    implementation(libs.clerk.backend.api)
    implementation(libs.spring.boot)
    constraints {
        implementation(libs.bouncycastle.provider) // A fixed version for Clerk's SDK.
    }
    testImplementation(libs.spring.boot.starter.test)
    testImplementation(libs.wiremock)
}
