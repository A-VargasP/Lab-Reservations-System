# Computer Lab Reservation System

**Course:** ISM4113 — Systems Design  
**Case Study:** Case 01 — Computer Lab Reservations  
**Student:** Adolfo Nicolas Vargas  
**Professor:** Dr. Daniel Narváez  

## Project Overview

The Computer Lab Reservation System is a full-stack web application developed for the Academic Operations Department to replace manual email-based laboratory scheduling. The system provides a centralized, real-time view of approved room occupancy, enforces institutional scheduling rules on the server prior to database persistence, and streamlines the request-and-review workflow between faculty instructors and scheduling coordinators.

## System Architecture and Technology Stack

The application follows a three-tier client-server architecture:

* **Frontend:** React (Vite) single-page web interface featuring role switching (`Instructor` vs. `Scheduling Coordinator`), daily schedule filtering, request submission forms with inline validation feedback, and a coordinator review queue.
* **Backend:** Python with Flask and Flask-CORS exposing a RESTful JSON API. All date, time, lead-time, capacity, and overlap validations are enforced server-side using centralized Python server time (`datetime`) to prevent client-clock manipulation or synchronization drift.
* **Database:** SQLite relational database normalized to Third Normal Form (3NF) across three entities (`USER`, `LAB`, and `RESERVATION`). A pre-populated `.db` file containing test users, laboratory capacities, and sample bookings is included in `backend/` for immediate evaluation.

## Pre-Configured Laboratories and Business Rules

### Campus Computer Laboratories
* **LAB-A (Room 101):** 15 student workstations
* **LAB-B (Room 102):** 25 student workstations
* **LAB-C (Room 201):** 35 student workstations

### Enforced Business Rules
1. **Chronological Time Order (BR-01):** Session end time must be strictly later than start time on the same calendar date (`end_time > start_time`).
2. **Seating Capacity Compliance (BR-02):** Requested class size must be a positive integer between 1 and the selected laboratory's maximum seat capacity.
3. **Non-Overlapping Approved Bookings (BR-03):** Approved reservations for the same laboratory and date cannot overlap in time (`New_Start < Existing_End AND New_End > Existing_Start`). Back-to-back consecutive sessions are permitted.
4. **Mandatory Decline Reason (BR-04):** Scheduling coordinators must record a non-empty text explanation whenever declining a pending reservation request.
5. **Minimum Advance Lead Time (BR-05):** Instructor reservation requests must be submitted at least 2 hours prior to the requested session start time, validated against the backend server clock.

## Repository Structure

```text
Lab-Reservations-System/
├── backend/
│   ├── app.py                # Flask REST API and server-side business rule validation
│   ├── database.py           # SQLite schema initialization and test data seeding
│   ├── lab_reservations.db   # Pre-populated SQLite database for evaluation
│   └── requirements.txt      # Python dependencies (Flask, Flask-Cors)
├── frontend/
│   ├── src/                  # React components, views, and API integration
│   ├── index.html            # Application entry point
│   └── package.json          # Node.js dependencies and Vite scripts
├── docs/                     # UML diagrams (Use-Case, Activity, and ERD)
├── .gitignore                # Git exclusion rules (configured to retain SQLite .db files)
└── README.md                 # Project documentation and setup instructions
```

## Installation and Execution Instructions

### Prerequisites
* Python 3.10 or higher
* Node.js 18 or higher and npm

### 1. Start the Backend Server (Flask)
Open a terminal in the repository root and run:

```bash
cd backend
pip install -r requirements.txt
python app.py
```

The backend API will start on `http://localhost:5000` and automatically verify the SQLite database tables and seed records.

### 2. Start the Frontend Application (React)
Open a second terminal in the repository root and run:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed in the terminal (typically `http://localhost:5173`) in your web browser.

## System Documentation and Artifacts

Process models (UML Use-Case Diagram and Activity Diagram), data models (Crow's Foot Entity-Relationship Diagram and 3NF Data Dictionary), screen specifications, and verification test artifacts are stored in the `docs/` directory and detailed in the accompanying Systems Design Final Report.
