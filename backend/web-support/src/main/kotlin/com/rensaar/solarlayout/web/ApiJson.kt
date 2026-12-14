package com.rensaar.solarlayout.web

import com.fasterxml.jackson.annotation.JsonInclude
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * The API's JSON: a property with no value is left out, never sent as
 * null, as the contracts describe optional properties.
 */
@Configuration(proxyBeanMethods = false)
class ApiJson {
    @Bean
    fun omitNullProperties() =
        JsonMapperBuilderCustomizer { builder ->
            builder.changeDefaultPropertyInclusion { it.withValueInclusion(JsonInclude.Include.NON_NULL) }
        }
}
