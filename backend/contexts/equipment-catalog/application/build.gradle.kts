// The equipment catalog context's use cases and the ports they need.
plugins {
    id("solarlayout.application")
}

dependencies {
    api(project(":equipment-catalog-domain"))
    api(project(":application-support"))
    testFixturesApi(testFixtures(project(":application-support")))
    testFixturesApi(testFixtures(project(":equipment-catalog-domain")))
}
