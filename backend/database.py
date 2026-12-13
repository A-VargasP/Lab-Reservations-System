from datetime import datetime, timedelta
import os
import sqlite3
from werkzeug.security import generate_password_hash

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lab_reservations.db")


def get_connection() -> sqlite3.Connection:
    """Create and return a SQLite connection with foreign keys enabled."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(reset: bool = False) -> None:
    """Initialize the SQLite database schema and seed initial test data."""
    with get_connection() as conn:
        cursor = conn.cursor()

        if reset:
            cursor.execute("DROP TABLE IF EXISTS Reservas;")
            cursor.execute("DROP TABLE IF EXISTS Usuarios;")
            cursor.execute("DROP TABLE IF EXISTS Laboratorios;")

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
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                nombre TEXT NOT NULL,
                departamento TEXT NOT NULL,
                rol TEXT NOT NULL CHECK (rol IN ('Instructor', 'Coordinator'))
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
                motivo_rechazo TEXT,
                creado_en TEXT NOT NULL,
                FOREIGN KEY (usuario_id) REFERENCES Usuarios(id),
                FOREIGN KEY (laboratorio_id) REFERENCES Laboratorios(id)
            );
            """
        )

        if cursor.execute("SELECT COUNT(*) FROM Laboratorios").fetchone()[0] == 0:
            cursor.executemany(
                """
                INSERT INTO Laboratorios (codigo, nombre, capacidad_maxima)
                VALUES (?, ?, ?)
                """,
                [
                    ("LAB-A", "Room 101", 15),
                    ("LAB-B", "Room 102", 25),
                    ("LAB-C", "Room 201", 35),
                ],
            )

        if cursor.execute("SELECT COUNT(*) FROM Usuarios").fetchone()[0] == 0:
            cursor.executemany(
                """
                INSERT INTO Usuarios (username, password_hash, nombre, departamento, rol)
                VALUES (?, ?, ?, ?, ?)
                """,
                [
                    (
                        "admin",
                        generate_password_hash("admin123"),
                        "Sarah Jenkins",
                        "Academic Operations",
                        "Coordinator",
                    ),
                    (
                        "elena.vance",
                        generate_password_hash("vance123"),
                        "Dr. Elena Vance",
                        "Computer Science",
                        "Instructor",
                    ),
                    (
                        "carlos.mendez",
                        generate_password_hash("mendez123"),
                        "Prof. Carlos Mendez",
                        "Information Systems",
                        "Instructor",
                    ),
                ],
            )

        if cursor.execute("SELECT COUNT(*) FROM Reservas").fetchone()[0] == 0:
            elena_id = cursor.execute(
                "SELECT id FROM Usuarios WHERE username = ?", ("elena.vance",)
            ).fetchone()["id"]
            carlos_id = cursor.execute(
                "SELECT id FROM Usuarios WHERE username = ?", ("carlos.mendez",)
            ).fetchone()["id"]

            lab_a_id = cursor.execute(
                "SELECT id FROM Laboratorios WHERE codigo = ?", ("LAB-A",)
            ).fetchone()["id"]
            lab_b_id = cursor.execute(
                "SELECT id FROM Laboratorios WHERE codigo = ?", ("LAB-B",)
            ).fetchone()["id"]
            lab_c_id = cursor.execute(
                "SELECT id FROM Laboratorios WHERE codigo = ?", ("LAB-C",)
            ).fetchone()["id"]

            tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
            now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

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
                    motivo_rechazo,
                    creado_en
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        elena_id,
                        lab_b_id,
                        tomorrow,
                        "10:00",
                        "11:15",
                        20,
                        "CS-301 Operating Systems Lab",
                        "Approved",
                        None,
                        now_str,
                    ),
                    (
                        carlos_id,
                        lab_a_id,
                        tomorrow,
                        "14:00",
                        "15:30",
                        12,
                        "IS-210 Database Systems",
                        "Pending",
                        None,
                        now_str,
                    ),
                    (
                        elena_id,
                        lab_c_id,
                        tomorrow,
                        "16:00",
                        "17:30",
                        28,
                        "CS-410 Distributed Systems",
                        "Declined",
                        "Scheduled hardware maintenance",
                        now_str,
                    ),
                ],
            )

        conn.commit()


if __name__ == "__main__":
    init_db(reset=True)
    print(f"Database recreated and seeded at {DB_PATH}")
