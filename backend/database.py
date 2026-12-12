from pathlib import Path
import sqlite3

DB_PATH = Path(__file__).resolve().parent / "lab_reservations.db"


def get_connection() -> sqlite3.Connection:
    """Create and return a SQLite connection with foreign keys enabled."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    """Initialize the SQLite database schema and insert initial test data."""
    with get_connection() as conn:
        cursor = conn.cursor()

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS Laboratorios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                codigo TEXT NOT NULL UNIQUE,
                nombre TEXT NOT NULL,
                capacidad_maxima INTEGER NOT NULL
            );
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS Usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                departamento TEXT NOT NULL,
                rol TEXT NOT NULL
            );
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS Reservas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL,
                laboratorio_id INTEGER NOT NULL,
                fecha TEXT NOT NULL,
                hora_inicio TEXT NOT NULL,
                hora_fin TEXT NOT NULL,
                cantidad_estudiantes INTEGER NOT NULL,
                curso_proposito TEXT NOT NULL,
                estado TEXT NOT NULL DEFAULT 'Pending',
                creado_en TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (usuario_id) REFERENCES Usuarios(id),
                FOREIGN KEY (laboratorio_id) REFERENCES Laboratorios(id)
            );
            """
        )

        # Seed initial data only when tables are empty to keep init_db() idempotent.
        if cursor.execute("SELECT COUNT(*) FROM Laboratorios").fetchone()[0] == 0:
            cursor.executemany(
                """
                INSERT INTO Laboratorios (codigo, nombre, capacidad_maxima)
                VALUES (?, ?, ?)
                """,
                [
                    ("LAB-A", "Room 101 - Systems Lab", 30),
                    ("LAB-B", "Room 102", 25),
                    ("LAB-C", "Room 204 - Networking Lab", 20),
                ],
            )

        if cursor.execute("SELECT COUNT(*) FROM Usuarios").fetchone()[0] == 0:
            cursor.executemany(
                """
                INSERT INTO Usuarios (nombre, departamento, rol)
                VALUES (?, ?, ?)
                """,
                [
                    ("Dr. Elena Vance", "Computer Science", "Docente"),
                    ("Prof. Carlos Mendez", "Electrical Engineering", "Docente"),
                ],
            )

        if cursor.execute("SELECT COUNT(*) FROM Reservas").fetchone()[0] == 0:
            elena_id = cursor.execute(
                "SELECT id FROM Usuarios WHERE nombre = ?", ("Dr. Elena Vance",)
            ).fetchone()["id"]
            carlos_id = cursor.execute(
                "SELECT id FROM Usuarios WHERE nombre = ?", ("Prof. Carlos Mendez",)
            ).fetchone()["id"]
            lab_b_id = cursor.execute(
                "SELECT id FROM Laboratorios WHERE codigo = ?", ("LAB-B",)
            ).fetchone()["id"]
            lab_a_id = cursor.execute(
                "SELECT id FROM Laboratorios WHERE codigo = ?", ("LAB-A",)
            ).fetchone()["id"]

            cursor.executemany(
                """
                INSERT INTO Reservas (
                    usuario_id,
                    laboratorio_id,
                    fecha,
                    hora_inicio,
                    hora_fin,
                    cantidad_estudiantes,
                    curso_proposito,
                    estado,
                    creado_en
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                """,
                [
                    (
                        elena_id,
                        lab_b_id,
                        "2026-12-15",
                        "10:00",
                        "11:15",
                        20,
                        "CS-301 Operating Systems Lab",
                        "Approved",
                    ),
                    (
                        carlos_id,
                        lab_a_id,
                        "2026-12-15",
                        "14:00",
                        "16:00",
                        24,
                        "EE-210 Digital Logic Practice",
                        "Pending",
                    ),
                ],
            )

        conn.commit()


if __name__ == "__main__":
    init_db()
    print(f"Database initialized at {DB_PATH}")
