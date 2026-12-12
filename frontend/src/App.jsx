import { useEffect, useState } from "react";
import "./App.css";

const API_BASE = "http://localhost:5000";

function App() {
  const [currentUser, setCurrentUser] = useState(null);

  // Login state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Live server clock (synced from /api/hora-actual, ticked every second)
  const [serverDateTime, setServerDateTime] = useState(null);
  const [serverFechaActual, setServerFechaActual] = useState("");

  // Catalogs & data
  const [laboratorios, setLaboratorios] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  // Instructor form state
  const [laboratorioId, setLaboratorioId] = useState("");
  const [fecha, setFecha] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [horaFin, setHoraFin] = useState("");
  const [cantidadEstudiantes, setCantidadEstudiantes] = useState("");
  const [cursoProposito, setCursoProposito] = useState("");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Coordinator state
  const [coordTab, setCoordTab] = useState("requests");
  const [coordError, setCoordError] = useState("");
  const [coordSuccess, setCoordSuccess] = useState("");

  // Decline modal state
  const [declineTargetId, setDeclineTargetId] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [declineModalError, setDeclineModalError] = useState("");

  // New user form state
  const [newNombre, setNewNombre] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newDepartamento, setNewDepartamento] = useState("");
  const [newRol, setNewRol] = useState("Instructor");

  // Sync server clock on mount and tick every second
  useEffect(() => {
    const syncClock = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/hora-actual`);
        if (res.ok) {
          const data = await res.json();
          const parsed = new Date(`${data.fecha_actual}T${data.hora_actual}`);
          if (!Number.isNaN(parsed.getTime())) {
            setServerDateTime(parsed);
            setServerFechaActual(data.fecha_actual);
            setFecha((prev) => prev || data.fecha_actual);
          }
        }
      } catch {
        // Ignore if server is unreachable on initial load
      }
    };
    syncClock();
  }, []);

  useEffect(() => {
    if (!serverDateTime) return;
    const timer = setInterval(() => {
      setServerDateTime((prev) => (prev ? new Date(prev.getTime() + 1000) : null));
    }, 1000);
    return () => clearInterval(timer);
  }, [Boolean(serverDateTime)]);

  const formatClock = (dt) => {
    if (!dt) return "Syncing...";
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    const hh = String(dt.getHours()).padStart(2, "0");
    const min = String(dt.getMinutes()).padStart(2, "0");
    const ss = String(dt.getSeconds()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
  };

  const loadAppData = async () => {
    try {
      const [labsRes, resRes, usersRes] = await Promise.all([
        fetch(`${API_BASE}/api/laboratorios`),
        fetch(`${API_BASE}/api/reservas`),
        fetch(`${API_BASE}/api/usuarios`),
      ]);

      if (labsRes.ok) {
        const labsData = await labsRes.json();
        setLaboratorios(labsData);
        if (labsData.length > 0) {
          setLaboratorioId((prev) => prev || String(labsData[0].id));
        }
      }
      if (resRes.ok) {
        setReservas(await resRes.json());
      }
      if (usersRes.ok) {
        setUsuarios(await usersRes.json());
      }
    } catch {
      setFormError("Unable to connect to the backend server at http://localhost:5000.");
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch(`${API_BASE}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Invalid username or password.");
      } else {
        setCurrentUser(data);
        setLoginUsername("");
        setLoginPassword("");
        setCoordTab("requests");
        await loadAppData();
      }
    } catch {
      setLoginError("Unable to connect to authentication server.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setLaboratorios([]);
    setReservas([]);
    setUsuarios([]);
    setLaboratorioId("");
    setHoraInicio("");
    setHoraFin("");
    setCantidadEstudiantes("");
    setCursoProposito("");
    setFormError("");
    setFormSuccess("");
    setCoordError("");
    setCoordSuccess("");
    setDeclineTargetId(null);
    setDeclineReason("");
    setDeclineModalError("");
    setNewNombre("");
    setNewUsername("");
    setNewPassword("");
    setNewDepartamento("");
    setNewRol("Instructor");
  };

  const handleClearForm = () => {
    setLaboratorioId(laboratorios.length > 0 ? String(laboratorios[0].id) : "");
    setHoraInicio("");
    setHoraFin("");
    setCantidadEstudiantes("");
    setCursoProposito("");
    setFormError("");
    setFormSuccess("");
  };

  const handleSubmitReservation = async (e) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/api/reservas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario_id: currentUser.id,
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
        setFormError(data.error || "Failed to submit reservation request.");
      } else {
        setFormSuccess(`Request #${data.id} submitted with status: ${data.estado}.`);
        setHoraInicio("");
        setHoraFin("");
        setCantidadEstudiantes("");
        setCursoProposito("");
        await loadAppData();
      }
    } catch {
      setFormError("Network error while submitting reservation request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id) => {
    setCoordError("");
    setCoordSuccess("");
    try {
      const res = await fetch(`${API_BASE}/api/reservas/${id}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "Approved" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoordError(data.error || "Failed to approve reservation.");
      } else {
        setCoordSuccess(`Reservation #${id} approved.`);
        await loadAppData();
      }
    } catch {
      setCoordError("Network error while updating reservation.");
    }
  };

  const openDeclineModal = (id) => {
    setDeclineTargetId(id);
    setDeclineReason("");
    setDeclineModalError("");
  };

  const handleConfirmDecline = async (e) => {
    e.preventDefault();
    setDeclineModalError("");
    if (!declineReason.trim()) {
      setDeclineModalError("A decline reason is required.");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/reservas/${declineTargetId}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado: "Declined",
          motivo_rechazo: declineReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeclineModalError(data.error || "Failed to decline reservation.");
      } else {
        setCoordSuccess(`Reservation #${declineTargetId} declined.`);
        setDeclineTargetId(null);
        setDeclineReason("");
        await loadAppData();
      }
    } catch {
      setDeclineModalError("Network error while declining reservation.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCoordError("");
    setCoordSuccess("");
    try {
      const res = await fetch(`${API_BASE}/api/usuarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: newNombre,
          username: newUsername,
          password: newPassword,
          departamento: newDepartamento,
          rol: newRol,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoordError(data.error || "Failed to create user.");
      } else {
        setCoordSuccess(`User '${data.username}' created successfully.`);
        setNewNombre("");
        setNewUsername("");
        setNewPassword("");
        setNewDepartamento("");
        setNewRol("Instructor");
        await loadAppData();
      }
    } catch {
      setCoordError("Network error while creating user.");
    }
  };

  const handleDeleteUser = async (id, username) => {
    setCoordError("");
    setCoordSuccess("");
    try {
      const res = await fetch(`${API_BASE}/api/usuarios/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setCoordError(data.error || "Failed to delete user.");
      } else {
        setCoordSuccess(`User '${username}' deleted.`);
        await loadAppData();
      }
    } catch {
      setCoordError("Network error while deleting user.");
    }
  };

  // ==================== LOGIN VIEW ====================
  if (!currentUser) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="login-brand">
            <span className="brand-dot" />
            <h1>LabReserve</h1>
          </div>
          <p className="login-subtitle">Computer Lab Scheduling &amp; Access Portal</p>

          {loginError && (
            <div className="alert alert-error" role="alert">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="stack-form">
            <div className="field">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="e.g. elena.vance"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={loggingIn}>
              {loggingIn ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </div>

        <div className="eval-card">
          <h3>Evaluation Credentials (Pre-seeded Test Accounts)</h3>
          <div className="eval-grid">
            <div className="eval-item">
              <span className="eval-role">Coordinator</span>
              <code>admin</code> / <code>admin123</code>
            </div>
            <div className="eval-item">
              <span className="eval-role">Instructor</span>
              <code>elena.vance</code> / <code>vance123</code>
            </div>
            <div className="eval-item">
              <span className="eval-role">Instructor</span>
              <code>carlos.mendez</code> / <code>mendez123</code>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const myReservations = reservas.filter((r) => r.usuario_id === currentUser.id);
  const approvedSchedule = reservas.filter((r) => r.estado === "Approved");
  const pendingCount = reservas.filter((r) => r.estado === "Pending").length;
  const approvedCount = approvedSchedule.length;

  return (
    <div className="app-shell">
      <header className="top-navbar">
        <div className="nav-inner">
          <div className="nav-brand">
            <span className="brand-dot" />
            <span className="nav-title">LabReserve &bull; Computer Lab Scheduling</span>
          </div>

          <div className="nav-right">
            <div className="nav-clock" title="Official Server Time">
              <span className="clock-label">Server Time:</span>
              <span className="clock-value">{formatClock(serverDateTime)}</span>
            </div>
            <div className="nav-user">
              <span className="user-name">{currentUser.nombre}</span>
              <span className="role-badge">{currentUser.rol}</span>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {/* ==================== INSTRUCTOR VIEW ==================== */}
        {currentUser.rol === "Instructor" && (
          <div className="instructor-grid">
            <section className="panel">
              <div className="panel-header">
                <h2>New Reservation Request</h2>
                <span className="lead-note">Minimum 2 hours advance lead time required</span>
              </div>

              {formError && (
                <div className="alert alert-error" role="alert">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="alert alert-success" role="status">
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleSubmitReservation} className="stack-form">
                <div className="field">
                  <label htmlFor="requester">Requester</label>
                  <input
                    id="requester"
                    type="text"
                    value={`${currentUser.nombre} — ${currentUser.departamento}`}
                    readOnly
                    className="readonly-input"
                  />
                </div>

                <div className="field">
                  <label htmlFor="lab-select">Laboratory</label>
                  <select
                    id="lab-select"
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

                <div className="field">
                  <label htmlFor="res-date">Date</label>
                  <input
                    id="res-date"
                    type="date"
                    min={serverFechaActual || undefined}
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    required
                  />
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="res-start">Start Time</label>
                    <input
                      id="res-start"
                      type="time"
                      value={horaInicio}
                      onChange={(e) => setHoraInicio(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="res-end">End Time</label>
                    <input
                      id="res-end"
                      type="time"
                      value={horaFin}
                      onChange={(e) => setHoraFin(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="res-students">Students</label>
                    <input
                      id="res-students"
                      type="number"
                      min="1"
                      placeholder="e.g. 20"
                      value={cantidadEstudiantes}
                      onChange={(e) => setCantidadEstudiantes(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="res-course">Course / Purpose</label>
                    <input
                      id="res-course"
                      type="text"
                      placeholder="e.g. CS-301 Operating Systems"
                      value={cursoProposito}
                      onChange={(e) => setCursoProposito(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? "Submitting..." : "Submit Request"}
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
            </section>

            <div className="instructor-right">
              <section className="panel">
                <div className="panel-header">
                  <h2>My Reservations</h2>
                </div>
                {myReservations.length === 0 ? (
                  <p className="empty-text">You have no reservation requests yet.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Lab</th>
                          <th>Date &amp; Time</th>
                          <th>Course</th>
                          <th>Status</th>
                          <th>Decline Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myReservations.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <strong>{r.laboratorio_codigo}</strong>
                            </td>
                            <td>
                              {r.fecha}
                              <div className="sub-cell">
                                {r.hora_inicio} - {r.hora_fin}
                              </div>
                            </td>
                            <td>{r.curso_proposito}</td>
                            <td>
                              <span className={`pill pill-${r.estado.toLowerCase()}`}>
                                {r.estado}
                              </span>
                            </td>
                            <td className="reason-cell">
                              {r.estado === "Declined" && r.motivo_rechazo
                                ? r.motivo_rechazo
                                : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-header">
                  <h2>Approved Lab Schedule</h2>
                </div>
                {approvedSchedule.length === 0 ? (
                  <p className="empty-text">No approved reservations scheduled.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Lab</th>
                          <th>Date</th>
                          <th>Time</th>
                          <th>Instructor</th>
                          <th>Course</th>
                        </tr>
                      </thead>
                      <tbody>
                        {approvedSchedule.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <strong>{r.laboratorio_codigo}</strong>
                            </td>
                            <td>{r.fecha}</td>
                            <td>
                              {r.hora_inicio} - {r.hora_fin}
                            </td>
                            <td>{r.usuario_nombre}</td>
                            <td>{r.curso_proposito}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ==================== COORDINATOR VIEW ==================== */}
        {currentUser.rol === "Coordinator" && (
          <div>
            <div className="tabs-bar">
              <button
                type="button"
                className={`tab-btn ${coordTab === "requests" ? "active" : ""}`}
                onClick={() => {
                  setCoordTab("requests");
                  setCoordError("");
                  setCoordSuccess("");
                }}
              >
                Reservation Requests
              </button>
              <button
                type="button"
                className={`tab-btn ${coordTab === "users" ? "active" : ""}`}
                onClick={() => {
                  setCoordTab("users");
                  setCoordError("");
                  setCoordSuccess("");
                }}
              >
                User Management
              </button>
              <button
                type="button"
                className={`tab-btn ${coordTab === "direct" ? "active" : ""}`}
                onClick={() => {
                  setCoordTab("direct");
                  setCoordError("");
                  setCoordSuccess("");
                  setFormError("");
                  setFormSuccess("");
                }}
              >
                Direct Booking (FR-09)
              </button>
            </div>

            {coordError && (
              <div className="alert alert-error" role="alert">
                {coordError}
              </div>
            )}
            {coordSuccess && (
              <div className="alert alert-success" role="status">
                {coordSuccess}
              </div>
            )}

            {coordTab === "requests" && (
              <>
                <div className="summary-grid">
                  <div className="summary-card">
                    <span className="summary-label">Pending</span>
                    <span className="summary-value">{pendingCount}</span>
                  </div>
                  <div className="summary-card">
                    <span className="summary-label">Approved</span>
                    <span className="summary-value">{approvedCount}</span>
                  </div>
                  <div className="summary-card">
                    <span className="summary-label">Total Labs</span>
                    <span className="summary-value">{laboratorios.length}</span>
                  </div>
                </div>

                <section className="panel">
                  <div className="panel-header">
                    <h2>All Reservation Requests</h2>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Lab</th>
                          <th>Date &amp; Time</th>
                          <th>Instructor</th>
                          <th>Course</th>
                          <th>Students</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reservas.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <strong>{r.laboratorio_codigo}</strong>
                              <div className="sub-cell">{r.laboratorio_nombre}</div>
                            </td>
                            <td>
                              {r.fecha}
                              <div className="sub-cell">
                                {r.hora_inicio} - {r.hora_fin}
                              </div>
                            </td>
                            <td>
                              {r.usuario_nombre}
                              <div className="sub-cell">{r.usuario_departamento}</div>
                            </td>
                            <td>{r.curso_proposito}</td>
                            <td>{r.cantidad_estudiantes}</td>
                            <td>
                              <span className={`pill pill-${r.estado.toLowerCase()}`}>
                                {r.estado}
                              </span>
                              {r.estado === "Declined" && r.motivo_rechazo && (
                                <div className="sub-cell">{r.motivo_rechazo}</div>
                              )}
                            </td>
                            <td>
                              {r.estado === "Pending" ? (
                                <div className="action-row">
                                  <button
                                    type="button"
                                    className="btn-xs btn-approve"
                                    onClick={() => handleApprove(r.id)}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-xs btn-decline"
                                    onClick={() => openDeclineModal(r.id)}
                                  >
                                    Decline
                                  </button>
                                </div>
                              ) : (
                                <span className="sub-cell">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}

            {coordTab === "direct" && (
              <section className="panel" style={{ maxWidth: "560px" }}>
                <div className="panel-header">
                  <h2>Direct Administrative Booking</h2>
                  <span className="lead-note">
                    Automatically saved as Approved (no 2-hour lead time required)
                  </span>
                </div>

                {formError && (
                  <div className="alert alert-error" role="alert">
                    {formError}
                  </div>
                )}
                {formSuccess && (
                  <div className="alert alert-success" role="status">
                    {formSuccess}
                  </div>
                )}

                <form onSubmit={handleSubmitReservation} className="stack-form">
                  <div className="field">
                    <label htmlFor="coord-requester">Coordinator</label>
                    <input
                      id="coord-requester"
                      type="text"
                      value={`${currentUser.nombre} — ${currentUser.departamento}`}
                      readOnly
                      className="readonly-input"
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="coord-lab-select">Laboratory</label>
                    <select
                      id="coord-lab-select"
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

                  <div className="field">
                    <label htmlFor="coord-res-date">Date</label>
                    <input
                      id="coord-res-date"
                      type="date"
                      min={serverFechaActual || undefined}
                      value={fecha}
                      onChange={(e) => setFecha(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="coord-res-start">Start Time</label>
                      <input
                        id="coord-res-start"
                        type="time"
                        value={horaInicio}
                        onChange={(e) => setHoraInicio(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="coord-res-end">End Time</label>
                      <input
                        id="coord-res-end"
                        type="time"
                        value={horaFin}
                        onChange={(e) => setHoraFin(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="coord-res-students">Students</label>
                      <input
                        id="coord-res-students"
                        type="number"
                        min="1"
                        placeholder="e.g. 20"
                        value={cantidadEstudiantes}
                        onChange={(e) => setCantidadEstudiantes(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="coord-res-course">Course / Purpose</label>
                      <input
                        id="coord-res-course"
                        type="text"
                        placeholder="e.g. Administrative Workshop"
                        value={cursoProposito}
                        onChange={(e) => setCursoProposito(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      {submitting ? "Booking..." : "Submit Direct Booking"}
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
              </section>
            )}

            {coordTab === "users" && (
              <div className="coordinator-users-grid">
                <section className="panel">
                  <div className="panel-header">
                    <h2>Register New User</h2>
                  </div>
                  <form onSubmit={handleCreateUser} className="stack-form">
                    <div className="field">
                      <label htmlFor="new-fullname">Full Name</label>
                      <input
                        id="new-fullname"
                        type="text"
                        value={newNombre}
                        onChange={(e) => setNewNombre(e.target.value)}
                        placeholder="e.g. Dr. Alan Turing"
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-username">Username</label>
                      <input
                        id="new-username"
                        type="text"
                        value={newUsername}
                        onChange={(e) => setNewUsername(e.target.value)}
                        placeholder="e.g. alan.turing"
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-password">Password</label>
                      <input
                        id="new-password"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Initial password"
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-dept">Department</label>
                      <input
                        id="new-dept"
                        type="text"
                        value={newDepartamento}
                        onChange={(e) => setNewDepartamento(e.target.value)}
                        placeholder="e.g. Computer Science"
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-role">Role</label>
                      <select
                        id="new-role"
                        value={newRol}
                        onChange={(e) => setNewRol(e.target.value)}
                      >
                        <option value="Instructor">Instructor</option>
                        <option value="Coordinator">Coordinator</option>
                      </select>
                    </div>
                    <button type="submit" className="btn btn-primary">
                      Create User
                    </button>
                  </form>
                </section>

                <section className="panel">
                  <div className="panel-header">
                    <h2>Registered Users</h2>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Full Name</th>
                          <th>Username</th>
                          <th>Department</th>
                          <th>Role</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usuarios.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <strong>{u.nombre}</strong>
                            </td>
                            <td>
                              <code>{u.username}</code>
                            </td>
                            <td>{u.departamento}</td>
                            <td>
                              <span className="role-badge">{u.rol}</span>
                            </td>
                            <td>
                              {u.username === "admin" ? (
                                <span className="protected-badge">Protected</span>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-xs btn-decline"
                                  onClick={() => handleDeleteUser(u.id, u.username)}
                                >
                                  Delete
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Decline Reason Modal */}
      {declineTargetId !== null && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Decline Reservation #{declineTargetId}</h3>
            <p className="modal-subtitle">
              Please provide a mandatory reason for declining this request.
            </p>
            {declineModalError && (
              <div className="alert alert-error">{declineModalError}</div>
            )}
            <form onSubmit={handleConfirmDecline} className="stack-form">
              <div className="field">
                <label htmlFor="decline-reason">Decline Reason</label>
                <textarea
                  id="decline-reason"
                  rows="3"
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="e.g. Scheduled hardware maintenance"
                  required
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-danger">
                  Confirm Decline
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setDeclineTargetId(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
