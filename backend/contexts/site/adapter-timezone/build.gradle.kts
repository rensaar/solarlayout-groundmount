// The time zone of a place, behind the domain's TimeZones port.
plugins {
    id("solarlayout.adapter")
}

dependencies {
    implementation(project(":site-application"))
    implementation(libs.spring.boot)
    implementation(libs.timeshape)
}
