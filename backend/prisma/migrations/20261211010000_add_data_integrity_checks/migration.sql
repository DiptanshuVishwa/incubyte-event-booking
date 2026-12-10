-- Event constraints
ALTER TABLE "Event"
ADD CONSTRAINT "Event_ticketPrice_nonnegative"
CHECK ("ticketPrice" >= 0);

ALTER TABLE "Event"
ADD CONSTRAINT "Event_totalCapacity_positive"
CHECK ("totalCapacity" > 0);

ALTER TABLE "Event"
ADD CONSTRAINT "Event_seatsAvailable_valid"
CHECK (
    "seatsAvailable" >= 0
    AND "seatsAvailable" <= "totalCapacity"
);

-- Booking constraints
ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_tickets_positive"
CHECK ("tickets" > 0);

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_unitPrice_nonnegative"
CHECK ("unitPriceAtBooking" >= 0);

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_totalPrice_nonnegative"
CHECK ("totalPrice" >= 0);

ALTER TABLE "Booking"
ADD CONSTRAINT "Booking_totalPrice_correct"
CHECK ("totalPrice" = "tickets" * "unitPriceAtBooking");

-- Case-insensitive unique event codes
CREATE UNIQUE INDEX "Event_eventCode_case_insensitive_key"
ON "Event" (LOWER("eventCode"));