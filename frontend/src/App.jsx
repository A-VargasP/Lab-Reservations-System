import { useEffect, useState } from "react";
import "./App.css";

const API_BASE = "http://localhost:5000";

function App() {
  const [serverTime, setServerTime] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [laboratorios, setLaboratorios] = useState([]);
  const [reservas, setReservas] = useState([]);

  const [usuarioId, setUsuarioId] = useState("");
  const [laboratorioId, setLaboratorioId] = useState("");
  const [fecha, setFecha] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [horaFin, setHoraFin] = useState("");
  const [cantidadEstudiantes, setCantidadEstudiantes] = useState("");
  const [cursoProposito, setCursoProposito] = useState("");

  const [errorBanner, setErrorBanner] = useState("");
  const [successBanner, setSuccessBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchServerTime = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/hora-actual`);
      if (res.ok) {
        const data = await res.json();
        setServerTime(data);
        setFecha((prev) => prev || data.fecha_actual);
      }
    } catch {
      setErrorBanner("No se pudo conectar con el servidor en http://localhost:5000.");
    }
  };

  const fetchReservas = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reservas`);
      if (res.ok) {
        const data = await res.json();
        setReservas(data);
      }
    } catch {
      setErrorBanner("No se pudieron cargar las reservas desde http://localhost:5000.");
    }
  };

  useEffect(() => {
    fetchServerTime();
    fetchReservas();

    const loadCatalogs = async () => {
      try {
        const [usersRes, labsRes] = await Promise.all([
          fetch(`${API_BASE}/api/usuarios`),
          fetch(`${API_BASE}/api/laboratorios`),
        ]);

        if (usersRes.ok) {
          const usersData = await usersRes.json();
          setUsuarios(usersData);
          if (usersData.length > 0) {
            setUsuarioId(String(usersData[0].id));
          }
        }

        if (labsRes.ok) {
          const labsData = await labsRes.json();
          setLaboratorios(labsData);
          if (labsData.length > 0) {
            setLaboratorioId(String(labsData[0].id));
          }
        }
      } catch {
        setErrorBanner("Error al cargar catálogos desde http://localhost:5000.");
      }
    };

    loadCatalogs();
  }, []);

  const handleClearForm = () => {
    setUsuarioId(usuarios.length > 0 ? String(usuarios[0].id) : "");
    setLaboratorioId(laboratorios.length > 0 ? String(laboratorios[0].id) : "");
    setFecha(serverTime?.fecha_actual || "");
    setHoraInicio("");
    setHoraFin("");
    setCantidadEstudiantes("");
    setCursoProposito("");
    setErrorBanner("");
    setSuccessBanner("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorBanner("");
    setSuccessBanner("");
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/api/reservas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario_id: Number(usuarioId),
          laboratorio_id: Number(laboratorioId),
          fecha,
          hora_inicio: horaInicio,
          hora_fin: horaFin,
          cantidad_estudiantes: Number(cantidadEstudiantes),
          curso_proposito: cursoProposito,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorBanner(data.error || "Ocurrió un error al procesar la solicitud.");
      } else {
        setSuccessBanner(
          `Reserva #${data.id} creada exitosamente (Estado: ${data.estado}).`
        );
        fetchServerTime();
        fetchReservas();
      }
    } catch {
      setErrorBanner("No se pudo enviar la solicitud al servidor.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateEstado = async (id, nuevoEstado) => {
    setErrorBanner("");
    setSuccessBanner("");
    try {
      const res = await fetch(`${API_BASE}/api/reservas/${id}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "No se pudo actualizar el estado.");
      } else {
        fetchReservas();
      }
    } catch {
      setErrorBanner("Error de conexión al actualizar el estado.");
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Lab Reservations System</h1>
        <p className="subtitle">Solicitud de Reserva de Laboratorio</p>
      </header>

      <section className="server-time-card">
        <div className="time-item">
          <span className="time-label">Fecha Oficial del Servidor</span>
          <span className="time-value">
            {serverTime ? serverTime.fecha_actual : "Cargando..."}
          </span>
        </div>
        <div className="time-item">
          <span className="time-label">Hora Oficial del Servidor</span>
          <span className="time-value">
            {serverTime ? serverTime.hora_actual : "Cargando..."}
          </span>
        </div>
        <div className="time-item">
          <span className="time-label">Hora Mínima Permitida Hoy (+2h)</span>
          <span className="time-value highlight">
            {serverTime ? serverTime.hora_minima_reserva : "Cargando..."}
          </span>
        </div>
      </section>

      {errorBanner && (
        <div className="banner banner-error" role="alert">
          <strong>Error:</strong> {errorBanner}
        </div>
      )}

      {successBanner && (
        <div className="banner banner-success" role="status">
          {successBanner}
        </div>
      )}

      <form className="reservation-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="usuario_id">Solicitante</label>
          <select
            id="usuario_id"
            value={usuarioId}
            onChange={(e) => setUsuarioId(e.target.value)}
            required
          >
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre} ({u.departamento})
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="laboratorio_id">Laboratorio</label>
          <select
            id="laboratorio_id"
            value={laboratorioId}
            onChange={(e) => setLaboratorioId(e.target.value)}
            required
          >
            {laboratorios.map((lab) => (
              <option key={lab.id} value={lab.id}>
                {lab.codigo}: {lab.nombre} (Max {lab.capacidad_maxima} seats)
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="fecha">Fecha</label>
            <input
              id="fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="hora_inicio">Hora de Inicio (HH:MM)</label>
            <input
              id="hora_inicio"
              type="time"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="hora_fin">Hora de Fin (HH:MM)</label>
            <input
              id="hora_fin"
              type="time"
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="cantidad_estudiantes">Cantidad de Estudiantes</label>
            <input
              id="cantidad_estudiantes"
              type="number"
              min="1"
              placeholder="Ej. 20"
              value={cantidadEstudiantes}
              onChange={(e) => setCantidadEstudiantes(e.target.value)}
              required
            />
          </div>

          <div className="form-group status-badge-group">
            <span className="status-badge">Initial Status: Pending</span>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="curso_proposito">Curso / Propósito</label>
          <input
            id="curso_proposito"
            type="text"
            placeholder="Ej. CS-301 Operating Systems Lab"
            value={cursoProposito}
            onChange={(e) => setCursoProposito(e.target.value)}
            required
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Sending..." : "Submit Request"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleClearForm}
          >
            Clear Form
          </button>
        </div>
      </form>

      <section className="reservations-section">
        <h2>Reservas Registradas</h2>
        {reservas.length === 0 ? (
          <p className="empty-state">No hay reservas registradas.</p>
        ) : (
          <div className="table-wrapper">
            <table className="reservations-table">
              <thead>
                <tr>
                  <th>Laboratorio</th>
                  <th>Fecha</th>
                  <th>Horario</th>
                  <th>Docente</th>
                  <th>Curso</th>
                  <th>Estudiantes</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {reservas.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.laboratorio_codigo}</strong>
                      <div className="sub-text">{r.laboratorio_nombre}</div>
                    </td>
                    <td>{r.fecha}</td>
                    <td>
                      {r.hora_inicio} - {r.hora_fin}
                    </td>
                    <td>{r.usuario_nombre}</td>
                    <td>{r.curso_proposito}</td>
                    <td>{r.cantidad_estudiantes}</td>
                    <td>
                      <span className={`estado-pill estado-${r.estado.toLowerCase()}`}>
                        {r.estado}
                      </span>
                    </td>
                    <td>
                      {r.estado === "Pending" ? (
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn-action btn-approve"
                            onClick={() => handleUpdateEstado(r.id, "Approved")}
                          >
                            Approved
                          </button>
                          <button
                            type="button"
                            className="btn-action btn-reject"
                            onClick={() => handleUpdateEstado(r.id, "Rejected")}
                          >
                            Rejected
                          </button>
                        </div>
                      ) : (
                        <span className="no-actions">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default App;
