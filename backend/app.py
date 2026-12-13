from datetime import datetime, timedelta
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

try:
    from backend.database import get_connection, init_db
except ImportError:
    from database import get_connection, init_db

DESFASE_PRUEBA_HORAS = 0

app = Flask(__name__)
CORS(app)

init_db()


def obtener_hora_servidor() -> datetime:
    """Return the current server datetime adjusted by DESFASE_PRUEBA_HORAS."""
    return datetime.now() + timedelta(hours=DESFASE_PRUEBA_HORAS)


@app.get("/api/hora-actual")
def get_hora_actual():
    """Return current server date, time, and minimum allowed reservation time (+2 hours)."""
    ahora = obtener_hora_servidor()
    hora_minima = ahora + timedelta(hours=2)
    return jsonify(
        {
            "fecha_actual": ahora.strftime("%Y-%m-%d"),
            "hora_actual": ahora.strftime("%H:%M:%S"),
            "hora_minima_reserva": hora_minima.strftime("%H:%M:%S"),
            "fecha_minima_reserva": hora_minima.strftime("%Y-%m-%d"),
        }
    )


@app.post("/api/login")
def login():
    """Authenticate user credentials against hashed passwords in SQLite."""
    data = request.get_json(silent=True) or {}
    username = str(data.get("username") or "").strip()
    password = str(data.get("password") or "")

    if not username or not password:
        return jsonify({"error": "Invalid username or password."}), 401

    conn = get_connection()
    try:
        user = conn.execute(
            """
            SELECT id, username, password_hash, nombre, departamento, rol
            FROM Usuarios
            WHERE username = ?
            """,
            (username,),
        ).fetchone()
    finally:
        conn.close()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid username or password."}), 401

    return jsonify(
        {
            "id": user["id"],
            "username": user["username"],
            "nombre": user["nombre"],
            "departamento": user["departamento"],
            "rol": user["rol"],
        }
    ), 200


@app.get("/api/laboratorios")
def get_laboratorios():
    """Return all laboratories ordered by id."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, codigo, nombre, capacidad_maxima FROM Laboratorios ORDER BY id"
        ).fetchall()
    return jsonify([dict(row) for row in rows])


@app.get("/api/usuarios")
def get_usuarios():
    """Return all users without exposing password_hash."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, username, nombre, departamento, rol FROM Usuarios ORDER BY id"
        ).fetchall()
    return jsonify([dict(row) for row in rows])


@app.post("/api/usuarios")
def create_usuario():
    """Create a new user with an encrypted password."""
    data = request.get_json(silent=True) or {}
    username = str(data.get("username") or "").strip()
    password = str(data.get("password") or "")
    nombre = str(data.get("nombre") or "").strip()
    departamento = str(data.get("departamento") or "").strip()
    rol = str(data.get("rol") or "").strip()

    if not all([username, password, nombre, departamento, rol]):
        return jsonify({"error": "All user fields are required."}), 400

    if rol not in ("Instructor", "Coordinator"):
        return jsonify({"error": "Role must be 'Instructor' or 'Coordinator'."}), 400

    conn = get_connection()
    try:
        existing = conn.execute(
            "SELECT id FROM Usuarios WHERE username = ?", (username,)
        ).fetchone()
        if existing:
            return jsonify({"error": f"Username '{username}' already exists."}), 409

        password_hash = generate_password_hash(password)
        cursor = conn.execute(
            """
            INSERT INTO Usuarios (username, password_hash, nombre, departamento, rol)
            VALUES (?, ?, ?, ?, ?)
            """,
            (username, password_hash, nombre, departamento, rol),
        )
        conn.commit()
        new_id = cursor.lastrowid
    finally:
        conn.close()

    return jsonify(
        {
            "id": new_id,
            "username": username,
            "nombre": nombre,
            "departamento": departamento,
            "rol": rol,
        }
    ), 201


@app.delete("/api/usuarios/<int:user_id>")
def delete_usuario(user_id: int):
    """Delete a user, protecting the primary 'admin' account."""
    conn = get_connection()
    try:
        user = conn.execute(
            "SELECT id, username FROM Usuarios WHERE id = ?", (user_id,)
        ).fetchone()
        if not user:
            return jsonify({"error": "User not found."}), 404

        if user["username"] == "admin":
            return jsonify(
                {"error": "Cannot delete the primary system administrator account."}
            ), 403

        conn.execute("DELETE FROM Reservas WHERE usuario_id = ?", (user_id,))
        conn.execute("DELETE FROM Usuarios WHERE id = ?", (user_id,))
        conn.commit()
    finally:
        conn.close()

    return jsonify({"message": "User deleted successfully."}), 200


@app.get("/api/reservas")
def get_reservas():
    """Return all reservations joined with laboratory and user details."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                r.id,
                r.usuario_id,
                u.username AS usuario_username,
                u.nombre AS usuario_nombre,
                u.departamento AS usuario_departamento,
                r.laboratorio_id,
                l.codigo AS laboratorio_codigo,
                l.nombre AS laboratorio_nombre,
                l.capacidad_maxima AS laboratorio_capacidad,
                r.fecha,
                r.hora_inicio,
                r.hora_fin,
                r.cantidad_estudiantes,
                r.curso_proposito,
                r.estado,
                r.motivo_rechazo,
                r.creado_en
            FROM Reservas r
            JOIN Usuarios u ON r.usuario_id = u.id
            JOIN Laboratorios l ON r.laboratorio_id = l.id
            ORDER BY r.fecha, r.hora_inicio, r.id
            """
        ).fetchall()
    return jsonify([dict(row) for row in rows])


@app.post("/api/reservas")
def create_reserva():
    """Validate and create a new laboratory reservation."""
    data = request.get_json(silent=True) or {}
    required_fields = [
        "usuario_id",
        "laboratorio_id",
        "fecha",
        "hora_inicio",
        "hora_fin",
        "cantidad_estudiantes",
        "curso_proposito",
    ]
    missing = [f for f in required_fields if data.get(f) in (None, "")]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

    try:
        usuario_id = int(data["usuario_id"])
        laboratorio_id = int(data["laboratorio_id"])
        cantidad_estudiantes = int(data["cantidad_estudiantes"])
    except (TypeError, ValueError):
        return jsonify(
            {"error": "usuario_id, laboratorio_id, and cantidad_estudiantes must be integers."}
        ), 400

    fecha = str(data["fecha"]).strip()
    hora_inicio = str(data["hora_inicio"]).strip()
    hora_fin = str(data["hora_fin"]).strip()
    curso_proposito = str(data["curso_proposito"]).strip()

    try:
        inicio_dt = datetime.strptime(f"{fecha} {hora_inicio}", "%Y-%m-%d %H:%M")
        fin_dt = datetime.strptime(f"{fecha} {hora_fin}", "%Y-%m-%d %H:%M")
    except ValueError:
        return jsonify({"error": "Invalid date/time format. Use YYYY-MM-DD and HH:MM."}), 400

    if fin_dt <= inicio_dt:
        return jsonify({"error": "End time must be after start time."}), 400

    ahora = obtener_hora_servidor()
    if inicio_dt.date() < ahora.date():
        return jsonify({"error": "Cannot create reservations for past dates."}), 400

    if cantidad_estudiantes <= 0:
        return jsonify({"error": "Number of students must be at least 1."}), 400

    conn = get_connection()
    try:
        user = conn.execute(
            "SELECT id, rol FROM Usuarios WHERE id = ?", (usuario_id,)
        ).fetchone()
        if not user:
            return jsonify({"error": "User not found."}), 404

        is_coordinator = user["rol"] == "Coordinator"
        if not is_coordinator and inicio_dt < ahora + timedelta(hours=2):
            return jsonify(
                {
                    "error": "Reservations must be requested at least 2 hours in advance of the current server time."
                }
            ), 400

        lab = conn.execute(
            "SELECT id, codigo, capacidad_maxima FROM Laboratorios WHERE id = ?",
            (laboratorio_id,),
        ).fetchone()
        if not lab:
            return jsonify({"error": "Laboratory not found."}), 404

        if cantidad_estudiantes > lab["capacidad_maxima"]:
            return jsonify(
                {
                    "error": f"Student count ({cantidad_estudiantes}) exceeds {lab['codigo']} maximum capacity ({lab['capacidad_maxima']} seats)."
                }
            ), 400

        overlap = conn.execute(
            """
            SELECT id, hora_inicio, hora_fin, estado
            FROM Reservas
            WHERE laboratorio_id = ?
              AND fecha = ?
              AND estado IN ('Pending', 'Approved')
              AND (? < hora_fin)
              AND (? > hora_inicio)
            LIMIT 1
            """,
            (laboratorio_id, fecha, hora_inicio, hora_fin),
        ).fetchone()

        if overlap:
            return jsonify(
                {
                    "error": f"Schedule conflict: {lab['codigo']} is already reserved from {overlap['hora_inicio']} to {overlap['hora_fin']} ({overlap['estado']})."
                }
            ), 409

        initial_status = "Approved" if is_coordinator else "Pending"
        creado_en = ahora.strftime("%Y-%m-%d %H:%M:%S")
        cursor = conn.execute(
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
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
            """,
            (
                usuario_id,
                laboratorio_id,
                fecha,
                hora_inicio,
                hora_fin,
                cantidad_estudiantes,
                curso_proposito,
                initial_status,
                creado_en,
            ),
        )
        conn.commit()
        new_id = cursor.lastrowid
    finally:
        conn.close()

    return jsonify(
        {
            "id": new_id,
            "estado": initial_status,
            "creado_en": creado_en,
            "message": "Reservation created successfully.",
        }
    ), 201


@app.patch("/api/reservas/<int:reserva_id>/estado")
def update_reserva_estado(reserva_id: int):
    """Update a reservation status to 'Approved' or 'Declined' with optional decline reason."""
    data = request.get_json(silent=True) or {}
    nuevo_estado = data.get("estado")
    motivo_rechazo = str(data.get("motivo_rechazo") or "").strip()

    if nuevo_estado not in ("Approved", "Declined"):
        return jsonify({"error": "Invalid status. Must be 'Approved' or 'Declined'."}), 400

    if nuevo_estado == "Declined" and not motivo_rechazo:
        return jsonify({"error": "A decline reason is required."}), 400

    conn = get_connection()
    try:
        existing = conn.execute(
            "SELECT id FROM Reservas WHERE id = ?", (reserva_id,)
        ).fetchone()
        if not existing:
            return jsonify({"error": "Reservation not found."}), 404

        conn.execute(
            "UPDATE Reservas SET estado = ?, motivo_rechazo = ? WHERE id = ?",
            (nuevo_estado, motivo_rechazo if nuevo_estado == "Declined" else None, reserva_id),
        )
        conn.commit()
    finally:
        conn.close()

    return jsonify(
        {
            "id": reserva_id,
            "estado": nuevo_estado,
            "motivo_rechazo": motivo_rechazo if nuevo_estado == "Declined" else None,
        }
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
