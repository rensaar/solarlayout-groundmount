package com.rensaar.solarlayout.site.adapter.timezone

import com.rensaar.solarlayout.site.domain.Position
import com.rensaar.solarlayout.site.domain.TimeZones
import net.iakovlev.timeshape.TimeZoneEngine
import org.springframework.stereotype.Component
import java.time.ZoneId

/**
 * Time zones from the Timeshape library, which holds the zone boundaries of
 * OpenStreetMap. Nothing leaves the process. The boundaries take about 220 MB
 * of memory and 1 second to load, so they load when the first site needs them.
 */
@Component
class TimeshapeTimeZones : TimeZones {
    private val engine by lazy { TimeZoneEngine.initialize() }

    override fun at(position: Position): ZoneId {
        val zones = engine.queryAll(position.latitude, position.longitude)
        // A few places lie in 2 zones. The first by name, so that the answer is the same each time.
        return checkNotNull(zones.minByOrNull { it.id }) { "No time zone at $position" }
    }
}
