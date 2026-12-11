package com.hotel.arrivals;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
public class ArrivalController {
    private final ArrivalProjection projection;

    public ArrivalController(ArrivalProjection projection) {
        this.projection = projection;
    }

    @GetMapping("/v1/properties/{propertyId}/arrivals")
    public List<ArrivalProjection.Arrival> arrivals(@PathVariable UUID propertyId,
                                                   @RequestParam LocalDate date) {
        return projection.list(propertyId, date);
    }
}
