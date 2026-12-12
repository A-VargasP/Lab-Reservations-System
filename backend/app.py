from datetime import datetime, timedelta
from flask import Flask, jsonify, request
from flask_cors import CORS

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
    """Return all users ordered by id."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, nombre, departamento, rol FROM Usuarios ORDER BY id"
        ).fetchall()
    return jsonify([dict(row) for row in rows])


@app.get("/api/reservas")
def get_reservas():
    """Return all reservations joined with laboratory and user details."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                r.id,
                r.usuario_id,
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
        return jsonify({"error": f"Campos requeridos faltantes: {', '.join(missing)}"}), 400

    try:
        usuario_id = int(data["usuario_id"])
        laboratorio_id = int(data["laboratorio_id"])
        cantidad_estudiantes = int(data["cantidad_estudiantes"])
    except (TypeError, ValueError):
        return jsonify({"error": "usuario_id, laboratorio_id y cantidad_estudiantes deben ser enteros."}), 400

    fecha = str(data["fecha"]).strip()
    hora_inicio = str(data["hora_inicio"]).strip()
    hora_fin = str(data["hora_fin"]).strip()
    curso_proposito = str(data["curso_proposito"]).strip()

    try:
        inicio_dt = datetime.strptime(f"{fecha} {hora_inicio}", "%Y-%m-%d %H:%M")
        fin_dt = datetime.strptime(f"{fecha} {hora_fin}", "%Y-%m-%d %H:%M")
    except ValueError:
        return jsonify({"error": "Formato inválido. Use fecha YYYY-MM-DD y horas HH:MM."}), 400

    if fin_dt <= inicio_dt:
        return jsonify({"error": "La hora de fin debe ser mayor a la hora de inicio."}), 400

    ahora = obtener_hora_servidor()
    if inicio_dt < ahora + timedelta(hours=2):
        return jsonify(
            {
                "error": "La reserva debe solicitarse con al menos 2 horas de anticipación respecto a la hora del servidor."
            }
        ), 400

    if cantidad_estudiantes <= 0:
        return jsonify({"error": "La cantidad de estudiantes debe ser mayor a 0."}), 400

    with get_connection() as conn:
        user = conn.execute("SELECT id FROM Usuarios WHERE id = ?", (usuario_id,)).fetchone()
        if not user:
            return jsonify({"error": "Usuario no encontrado."}), 404

        lab = conn.execute(
            "SELECT id, codigo, capacidad_maxima FROM Laboratorios WHERE id = ?",
            (laboratorio_id,),
        ).fetchone()
        if not lab:
            return jsonify({"error": "Laboratorio no encontrado."}), 404

        if cantidad_estudiantes > lab["capacidad_maxima"]:
            return jsonify(
                {
                    "error": f"La cantidad de estudiantes ({cantidad_estudiantes}) supera la capacidad máxima del laboratorio ({lab['capacidad_maxima']})."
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
                    "error": f"Conflicto de horario: el laboratorio {lab['codigo']} ya está ocupado de {overlap['hora_inicio']} a {overlap['hora_fin']} ({overlap['estado']})."
                }
            ), 409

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
                creado_en
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?)
            """,
            (
                usuario_id,
                laboratorio_id,
                fecha,
                hora_inicio,
                hora_fin,
                cantidad_estudiantes,
                curso_proposito,
                creado_en,
            ),
        )
        conn.commit()
        new_id = cursor.lastrowid

    return jsonify(
        {
            "id": new_id,
            "estado": "Pending",
            "creado_en": creado_en,
            "message": "Reserva creada exitosamente.",
        }
    ), 201


@app.patch("/api/reservas/<int:reserva_id>/estado")
def update_reserva_estado(reserva_id: int):
    """Update a reservation status to 'Approved' or 'Rejected'."""
    data = request.get_json(silent=True) or {}
    nuevo_estado = data.get("estado")

    if nuevo_estado not in ("Approved", "Rejected"):
        return jsonify({"error": "Estado inválido. Debe ser 'Approved' o 'Rejected'."}), 400

    with get_connection() as conn:
        existing = conn.execute(
            "SELECT id FROM Reservas WHERE id = ?", (reserva_id,)
        ).fetchone()
        if not existing:
            return jsonify({"error": "Reserva no encontrada."}), 404

        conn.execute(
            "UPDATE Reservas SET estado = ? WHERE id = ?",
            (nuevo_estado, reserva_id),
        )
        conn.commit()

    return jsonify({"id": reserva_id, "estado": nuevo_estado})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
