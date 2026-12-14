plugins {
    id("solarlayout.application")
}

dependencies {
    api(project(":tenancy-domain"))
    api(project(":application-support"))
    testImplementation(testFixtures(project(":application-support")))
}
