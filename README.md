HotelManagement
Hotel reservation and front-desk application for The Linden House, a sample 250-room property. The dashboard brings room availability, reservations, and expected arrivals into one workspace.
Features
- Search available room types by check-in and checkout date and see the total for the stay.
- Create reservations and look up expected arrivals by date.
- Browse a directory for the restaurant, bar, pool, gym, parking, and safe boxes.
- Explore the dashboard with sample data in demo mode.
The initial GitHub commit contains the dashboard, Reservations service, and Arrivals service. A separate guest booking and staff reservations update adds the guest booking page, staff access, check-in, checkout, and cancellation. These portal features require the updated backend and frontend together.
Architecture
Component	Technology and role
Frontend	React, TypeScript, and Vite power the dashboard and forward local API requests.
Reservations	Java 25 and Spring Boot handle availability, pricing, and booking. PostgreSQL stores nightly inventory and reservations.
Arrivals	A separate Spring Boot service consumes reservation events from Apache Kafka and maintains an arrivals list in its own PostgreSQL database.
Local infrastructure	Docker Compose runs PostgreSQL and Kafka. Flyway manages database migrations.


The Reservations service records each confirmed booking and its outbox event in one database transaction. Kafka delivers the event to the Arrivals service, so the arrivals list may update shortly after booking.
Run locally on Windows
Install Git, Java 25, Maven 3.9+, Node.js 24, and Docker Desktop with Compose. Start Docker Desktop, then run these commands in PowerShell from the directory where you want to clone the repository:
