# Fleet IO

A simple event-driven system to track delivery trucks in real-time using Spring Boot and RabbitMQ. This project is
designed to demonstrate how to build a scalable, decoupled architecture using messaging queues.

## System Architecture Overview

The system consists of three distinct Spring Boot applications (or three distinct modules within one app if you
prefer to start simple) communicating entirely through RabbitMQ.

- **Fleet Simulator** (Producer): A scheduled task that generates fake GPS coordinates for delivery trucks and publishes
  them to the queue.
- **Location Preditor**: A RESTful API that allows developer to predict the next location of a truck based on its
  current and past locations for mocking purposes. 
- **RabbitMQ (Broker)**: Holds a Topic Exchange named fleet.tracking.exchange.
- **Ingestion Worker (Consumer 1)**: Listens for all location pings, batches them, and saves them to a relational
  database.
- **Geofence Alert Worker (Consumer 2)**: Listens only for specific regions and triggers an alert if a truck leaves a
  defined
  boundary.

## Tech Stack

- **Language & Framework**: Java 17+, Spring Boot 4.x, TypeScript, Node.js
- **Messaging**: Spring Boot Starter AMQP (RabbitMQ)
- **Database**: PostgreSQL with PostGIS extension for geospatial queries
- **Infrastructure**: Docker (to run RabbitMQ and PostgreSQL locally without polluting your system).

## The Data Payload (The Event)

Every time a truck pings its location, the Producer will send a JSON message. We'll call this the
LocationPingedEvent.