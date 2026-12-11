package com.hotel.reservations;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/properties/{propertyId}")
public class ReservationController {
    private final ReservationService service;

    public ReservationController(ReservationService service) {
        this.service = service;
    }

    @GetMapping("/availability")
    public List<ReservationService.Offer> availability(@PathVariable UUID propertyId,
            @RequestParam LocalDate arrival, @RequestParam LocalDate departure) {
        return service.availability(propertyId, arrival, departure);
    }

    @PostMapping("/reservations")
    public ReservationService.Reservation reserve(@PathVariable UUID propertyId,
            @RequestHeader("Idempotency-Key") @Size(min = 1, max = 128) String key,
            @Valid @RequestBody ReservationService.Request request) {
        return service.book(propertyId, key, request);
    }
}
