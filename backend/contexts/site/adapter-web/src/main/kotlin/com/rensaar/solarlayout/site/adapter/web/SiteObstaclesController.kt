package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.adapter.web.api.AddedObstacle
import com.rensaar.solarlayout.site.adapter.web.api.DrawObstacle
import com.rensaar.solarlayout.site.adapter.web.api.DrawableType
import com.rensaar.solarlayout.site.adapter.web.api.DrawnShapeProblem
import com.rensaar.solarlayout.site.adapter.web.api.FactLimits
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleType
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleTypes
import com.rensaar.solarlayout.site.adapter.web.api.RedrawObstacle
import com.rensaar.solarlayout.site.adapter.web.api.ShapeCheck
import com.rensaar.solarlayout.site.adapter.web.api.SiteImport
import com.rensaar.solarlayout.site.adapter.web.api.SiteObstaclesApi
import com.rensaar.solarlayout.site.adapter.web.api.ValueLimit
import com.rensaar.solarlayout.site.application.BringBackObstacle
import com.rensaar.solarlayout.site.application.CheckDrawnShape
import com.rensaar.solarlayout.site.application.RemoveObstacle
import com.rensaar.solarlayout.site.application.SiteUseCases
import com.rensaar.solarlayout.site.domain.LOWEST_SETBACK
import com.rensaar.solarlayout.site.domain.LineCurrent
import com.rensaar.solarlayout.site.domain.ObstacleFact
import com.rensaar.solarlayout.site.domain.ObstacleKind
import com.rensaar.solarlayout.web.CurrentActor
import com.rensaar.solarlayout.web.ETags
import org.springframework.core.convert.converter.Converter
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Component
import org.springframework.web.bind.annotation.RestController
import com.rensaar.solarlayout.site.adapter.web.api.ObstacleFact as ApiObstacleFact
import com.rensaar.solarlayout.site.application.AddObstacle as AddObstacleUseCase
import com.rensaar.solarlayout.site.application.RedrawObstacle as RedrawObstacleUseCase

/** Obstacles that the user adds, draws again, removes and brings back without a file (Q87). */
@RestController
class SiteObstaclesController(
    private val site: SiteUseCases,
) : SiteObstaclesApi {
    override fun listObstacleTypes(): ResponseEntity<ObstacleTypes> {
        val types = site.listObstacleTypes(CurrentActor.get(), Unit)
        val items =
            types.waysToDraw.map { (kind, ways) ->
                DrawableType(ObstacleType.valueOf(kind.name), ways.map { it.toResponse() })
            }
        val facts =
            ObstacleFact.entries.map {
                FactLimits(ApiObstacleFact.valueOf(it.name), it.isRequired, it.lowest?.value, it.lowest?.isAllowed)
            }
        return ResponseEntity.ok(
            ObstacleTypes(
                items = items,
                facts = facts,
                setback = ValueLimit(LOWEST_SETBACK.value, LOWEST_SETBACK.isAllowed),
                lineVoltages = LineCurrent.entries.map { types.setbacks.lines.toResponse(it) },
            ),
        )
    }

    override fun checkDrawnShape(
        type: ObstacleType,
        redrawObstacle: RedrawObstacle,
    ): ResponseEntity<ShapeCheck> {
        val query = CheckDrawnShape.Query(ObstacleKind.valueOf(type.name), redrawObstacle.geometry.toShape())
        val problem = site.checkDrawnShape(CurrentActor.get(), query)
        return ResponseEntity.ok(ShapeCheck(problem?.let { DrawnShapeProblem.valueOf(it.name) }))
    }

    override fun addObstacle(
        ifMatch: String,
        importId: String,
        drawObstacle: DrawObstacle,
    ): ResponseEntity<AddedObstacle> {
        val command =
            AddObstacleUseCase.Command(
                draftRef(importId, ifMatch),
                ObstacleKind.valueOf(drawObstacle.type.name),
                drawObstacle.geometry.toShape(),
            )
        val added = site.addObstacle(CurrentActor.get(), command)
        val etag = ETags.of(added.review.import.version)
        return ResponseEntity.ok().eTag(etag).body(AddedObstacle(added.review.toResponse(), added.place))
    }

    override fun redrawObstacle(
        ifMatch: String,
        importId: String,
        place: Int,
        redrawObstacle: RedrawObstacle,
    ): ResponseEntity<SiteImport> {
        val shape = redrawObstacle.geometry.toShape()
        val command = RedrawObstacleUseCase.Command(draftRef(importId, ifMatch), place, shape)
        return ok(site.redrawObstacle(CurrentActor.get(), command))
    }

    override fun removeObstacle(
        ifMatch: String,
        importId: String,
        place: Int,
    ): ResponseEntity<SiteImport> =
        ok(site.removeObstacle(CurrentActor.get(), RemoveObstacle.Command(draftRef(importId, ifMatch), place)))

    override fun bringBackObstacle(
        ifMatch: String,
        importId: String,
        place: Int,
    ): ResponseEntity<SiteImport> =
        ok(site.bringBackObstacle(CurrentActor.get(), BringBackObstacle.Command(draftRef(importId, ifMatch), place)))
}

/** Reads the `type` in an address in the contract's form, such as `water-body`. */
@Component
class ObstacleTypeConverter : Converter<String, ObstacleType> {
    override fun convert(source: String): ObstacleType = ObstacleType.forValue(source)
}
