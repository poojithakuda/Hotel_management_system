import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  Activity, ArrowRight, BedDouble, Bell, CalendarCheck, CalendarDays, CalendarPlus,
  ChartNoAxesCombined, ChevronDown, CircleDollarSign, ClipboardCheck, Clock3, CreditCard,
  DoorOpen, House, LogOut, Menu, Search, Settings, Sparkles, UserPlus, Users, X,
} from "lucide-react";
import api, { errorMessage } from "./api";
import { AuthProvider, useAuth } from "./auth";
import HomePage from "./Home";
import LoginPage from "./Login";
import RegisterPage from "./Register";

const navigation = [
  { label: "Overview", path: "/dashboard", icon: House, roles: ["admin", "receptionist", "staff"] },
  { label: "Rooms", path: "/rooms", icon: BedDouble, roles: ["admin", "receptionist", "staff"] },
  { label: "Room categories", path: "/categories", icon: DoorOpen, roles: ["admin", "receptionist"] },
  { label: "Customers", path: "/customers", icon: Users, roles: ["admin", "receptionist"] },
  { label: "Reservations", path: "/reservations", icon: CalendarDays, roles: ["admin", "receptionist"] },
  { label: "Check-in / out", path: "/check-in-out", icon: ClipboardCheck, roles: ["admin", "receptionist"] },
  { label: "Payments", path: "/payments", icon: CircleDollarSign, roles: ["admin", "receptionist"] },
  { label: "Housekeeping", path: "/housekeeping", icon: Activity, roles: ["admin", "receptionist", "staff"] },
  { label: "Maintenance", path: "/maintenance", icon: Settings, roles: ["admin", "receptionist", "staff"] },
  { label: "Additional services", path: "/services", icon: CircleDollarSign, roles: ["admin", "receptionist"] },
  { label: "Staff", path: "/staff", icon: Users, roles: ["admin"] },
  { label: "Reports", path: "/reports", icon: ChartNoAxesCombined, roles: ["admin", "receptionist"] },
  { label: "My profile", path: "/profile", icon: Settings, roles: ["admin", "receptionist", "staff"] },
];

function Protected() {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

function StaffOnly() {
  const { user } = useAuth();
  return ["admin", "receptionist", "staff"].includes(user.role) ? <Outlet /> : <Navigate to="/" replace />;
}

function Shell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const nav = navigation.filter((item) => item.roles.includes(user.role));
  const title = nav.find((item) => item.path === location.pathname)?.label || "Overview";
  return <div className="app-shell">
    {mobileOpen && <button className="mobile-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close menu" />}
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><span className="brand-mark">S</span><span>staywise<small>HOTEL MANAGEMENT</small></span><button className="icon-button mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close"><X size={18} /></button></div>
      <div className="hotel-switch"><div className="hotel-symbol">H</div><div><strong>Grand Meridian</strong><small>Downtown · 128 rooms</small></div><ChevronDown size={15} /></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="navigation">{nav.map(({ label, path, icon: Icon }) => <Link key={path} to={path} onClick={() => setMobileOpen(false)} className={`nav-link ${location.pathname === path ? "active" : ""}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></Link>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-graphic">✦</div><strong>Need a hand?</strong><p>Our support team is here to help you.</p><button onClick={() => window.open("mailto:support@staywise.example")}>Contact support <span>↗</span></button></div><div className="user-mini"><div className="avatar">{user.name?.slice(0, 1).toUpperCase()}</div><div className="user-mini-copy"><strong>{user.name}</strong><small>{user.role}</small></div><button className="icon-button" title="Sign out" onClick={logout}><LogOut size={17} /></button></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button><div className="breadcrumbs">Workspace <span>/</span> <strong>{title}</strong></div></div><div className="topbar-right"><span className="today-label">{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span><div className="topbar-menu">
        <button className="icon-button notification-button" aria-label="Open operations shortcuts" aria-expanded={notificationsOpen} onClick={() => { setNotificationsOpen(!notificationsOpen); setProfileOpen(false); }}><Bell size={18} /><i /></button>
        {notificationsOpen && <div className="topbar-popover notification-popover"><strong>Operations</strong><p>Jump to today’s guest and room activity.</p><Link to={user.role === "staff" ? "/housekeeping" : "/reservations"} onClick={() => setNotificationsOpen(false)}><CalendarCheck size={16} /><span>{user.role === "staff" ? "View housekeeping tasks" : "Review reservations"}</span><ArrowRight size={14} /></Link><Link to="/rooms" onClick={() => setNotificationsOpen(false)}><BedDouble size={16} /><span>Check room availability</span><ArrowRight size={14} /></Link></div>}
      </div><div className="topbar-menu profile-menu">
        <button className="profile-trigger" aria-expanded={profileOpen} onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false); }}><span className="top-avatar">{user.name?.slice(0, 1).toUpperCase()}</span><span className="profile-trigger-copy"><strong>{user.name}</strong><small>{user.role}</small></span><ChevronDown size={15} /></button>
        {profileOpen && <div className="topbar-popover profile-popover"><div className="profile-popover-heading"><strong>{user.name}</strong><small>{user.email}</small></div><Link to="/profile" onClick={() => setProfileOpen(false)}><Settings size={16} /><span>My profile</span></Link><button onClick={logout}><LogOut size={16} /><span>Sign out</span></button></div>}
      </div></div></header>
      <section className="page-content"><Outlet /></section>
    </main>
  </div>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [resources, setResources] = useState({ rooms: [], reservations: [], payments: [], customers: [], housekeeping: [] });
  const [resourceErrors, setResourceErrors] = useState({});
  const [resourceLoading, setResourceLoading] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    api.get("/dashboard")
      .then(({ data: result }) => { if (active) setData(result); })
      .catch((e) => { if (active) setError(errorMessage(e)); });

    const requests = {
      rooms: api.get("/rooms", { params: { status: "Available" } }),
      housekeeping: api.get("/housekeeping"),
    };
    if (user.role !== "staff") {
      requests.reservations = api.get("/reservations");
      requests.payments = api.get("/payments");
      requests.customers = api.get("/customers");
    }
    setResourceLoading(Object.fromEntries(Object.keys(requests).map((key) => [key, true])));
    Promise.allSettled(Object.entries(requests).map(([, request]) => request)).then((results) => {
      if (!active) return;
      const nextResources = { rooms: [], reservations: [], payments: [], customers: [], housekeeping: [] };
      const nextErrors = {};
      Object.entries(requests).forEach(([key], index) => {
        const result = results[index];
        if (result.status === "fulfilled") nextResources[key] = result.value.data;
        else nextErrors[key] = errorMessage(result.reason);
      });
      setResources(nextResources);
      setResourceErrors(nextErrors);
      setResourceLoading(Object.fromEntries(Object.keys(requests).map((key) => [key, false])));
    });
    return () => { active = false; };
  }, [user.role]);
  if (error) return <div className="alert">{error}</div>;
  if (!data) return <Loading />;
  if (user.role === "staff") return <StaffDashboard user={user} data={data} resources={resources} errors={resourceErrors} loading={resourceLoading} />;

  const occupancy = data.total_rooms ? Math.round((data.occupied_rooms / data.total_rooms) * 100) : 0;
  const stats = [
    { label: "Total rooms", value: data.total_rooms, icon: BedDouble, color: "navy", detail: "Across your property" },
    { label: "Available now", value: data.available_rooms, icon: DoorOpen, color: "sage", detail: "Ready to welcome guests" },
    { label: "Currently occupied", value: data.occupied_rooms, icon: Users, color: "blue", detail: `${occupancy}% room occupancy` },
    { label: "Arrivals today", value: data.today_check_ins, icon: CalendarCheck, color: "gold", detail: "Scheduled check-ins" },
    { label: "Departures today", value: data.today_check_outs, icon: Clock3, color: "slate", detail: "Scheduled check-outs" },
    { label: "Reservations", value: data.reservations, icon: CalendarDays, color: "plum", detail: "All-time bookings" },
  ];
  const actions = [
    { label: "Add reservation", description: "Create a guest booking", icon: CalendarPlus, to: "/reservations", state: { openCreate: "reservations" } },
    { label: "Register customer", description: "Add a guest profile", icon: UserPlus, to: "/customers", state: { openCreate: "customers" } },
    { label: "Check availability", description: "Find a room for a stay", icon: Search, to: "/reservations", state: { openCreate: "reservations" } },
    { label: "Manage rooms", description: "Review your inventory", icon: BedDouble, to: "/rooms" },
    { label: "Process check-in", description: "Welcome an arriving guest", icon: CalendarCheck, to: "/check-in-out" },
    { label: "Process check-out", description: "Complete a guest stay", icon: DoorOpen, to: "/check-in-out" },
  ];
  const normalizedSearch = search.trim().toLowerCase();
  const filteredReservations = resources.reservations.filter((reservation) => {
    const matchesSearch = !normalizedSearch || [
      reservation.booking_code, reservation.customer?.full_name, reservation.room?.number,
    ].some((value) => String(value || "").toLowerCase().includes(normalizedSearch));
    return matchesSearch && (statusFilter === "All statuses" || reservation.status === statusFilter);
  }).slice(0, 8);
  const paymentTotals = resources.payments.reduce((totals, payment) => {
    totals[payment.reservation_id] = (totals[payment.reservation_id] || 0) + Number(payment.amount || 0);
    return totals;
  }, {});
  const months = buildMonthlyPerformance(resources.reservations, resources.payments);
  const activityItems = buildRecentActivity(resources.customers, resources.payments, resources.housekeeping);

  return <div className="dashboard-home">
    <section className="dashboard-hero">
      <div className="dashboard-hero-copy">
        <span className="hero-eyebrow"><Sparkles size={14} /> YOUR HOTEL, AT A GLANCE</span>
        <h1>Welcome back, {user.name?.split(" ")[0] || "there"}.</h1>
        <p>A considered view of today’s arrivals, room availability, and the details that keep every stay running smoothly.</p>
        <div className="hero-actions"><Link className="hero-button hero-button-primary" to="/rooms">Explore rooms <ArrowRight size={16} /></Link><Link className="hero-button hero-button-quiet" to="/reservations">Manage reservations</Link></div>
      </div>
      <div className="hero-caption"><span className="hero-caption-dot" /> HOTEL OPERATIONS <span>·</span> {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}</div>
    </section>

    <section className="overview-section" aria-label="Hotel statistics">
      <div className="section-intro"><div><span className="section-kicker">TODAY, IN FOCUS</span><h2>Property overview</h2></div><span className="data-source-note">Live operational data</span></div>
      <div className="overview-stat-grid">{stats.map(({ label, value, icon: Icon, color, detail }) => <article className="overview-stat" key={label}><div className={`overview-stat-icon ${color}`}><Icon size={18} strokeWidth={1.8} /></div><div className="overview-stat-content"><span>{label}</span><strong>{value ?? 0}</strong><small>{detail}</small></div></article>)}</div>
    </section>

    <section className="overview-section">
      <div className="section-intro"><div><span className="section-kicker">AT YOUR FINGERTIPS</span><h2>Quick actions</h2></div><span className="section-side-note">A faster front desk starts here</span></div>
      <div className="quick-action-grid">{actions.map(({ label, description, icon: Icon, to, state }) => <Link className="quick-action" to={to} state={state} key={label}><span className="quick-action-icon"><Icon size={19} strokeWidth={1.8} /></span><span className="quick-action-copy"><strong>{label}</strong><small>{description}</small></span><ArrowRight className="quick-action-arrow" size={16} /></Link>)}</div>
    </section>

    <section className="overview-section">
      <div className="section-intro"><div><span className="section-kicker">READY FOR ARRIVAL</span><h2>Available rooms</h2><p>Rooms marked available in your live inventory.</p></div><Link className="section-link" to="/rooms">View all rooms <ArrowRight size={15} /></Link></div>
      {resourceLoading.rooms ? <Loading /> : resourceErrors.rooms ? <div className="alert">{resourceErrors.rooms}</div> : resources.rooms.length ? <div className="room-preview-grid">{resources.rooms.slice(0, 3).map((room, index) => <article className="room-preview-card" key={room.id}>
        <div className="room-preview-image" style={{ backgroundImage: `url("${roomImages[index % roomImages.length]}")` }}><span className="room-availability-pill"><i /> Available</span><span className="room-image-number">ROOM {room.number}</span></div>
        <div className="room-preview-body"><div className="room-preview-title"><div><span className="room-category-label">{room.category?.name || "Guest room"}</span><h3>Room {room.number}</h3></div><span className="room-capacity"><Users size={14} /> {room.category?.capacity || "—"} guests</span></div>
          <div className="room-preview-footer"><strong>{money(room.category?.base_price)} <small>/ night</small></strong><div><Link className="room-card-link" to="/rooms">Details</Link><Link className="room-card-book" to="/reservations">Book room <ArrowRight size={14} /></Link></div></div></div>
      </article>)}</div> : <EmptyState title="No rooms currently available" description="Available inventory will appear here when rooms are ready to book." compact />}
    </section>

    <section className="overview-section">
      <div className="section-intro"><div><span className="section-kicker">GUEST JOURNEY</span><h2>Recent reservations</h2><p>Review the latest bookings and their payment progress.</p></div><Link className="section-link" to="/reservations">All reservations <ArrowRight size={15} /></Link></div>
      {resourceLoading.reservations ? <Loading /> : resourceErrors.reservations ? <div className="alert">{resourceErrors.reservations}</div> : <div className="panel reservations-overview">
        <div className="reservation-toolbar"><label className="reservation-search"><Search size={16} /><input aria-label="Search reservations" placeholder="Search booking, guest, or room" value={search} onChange={(event) => setSearch(event.target.value)} /></label><label className="reservation-filter"><span>Filter</span><select aria-label="Filter by reservation status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All statuses</option>{["Pending", "Confirmed", "Checked-in", "Checked-out", "Cancelled"].map((status) => <option key={status}>{status}</option>)}</select></label></div>
        {filteredReservations.length ? <div className="table-wrap"><table className="overview-reservation-table"><thead><tr><th>Booking ID</th><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th>Booking status</th><th>Payment</th><th aria-label="Actions" /></tr></thead><tbody>{filteredReservations.map((reservation) => {
          const paid = paymentTotals[reservation.id] || 0;
          const total = Number(reservation.total_amount || 0);
          const paymentStatus = paid >= total && paid > 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
          return <tr key={reservation.id}><td className="booking-id">{reservation.booking_code}</td><td>{reservation.customer?.full_name || "Guest"}</td><td>{reservation.room?.number || "—"}</td><td>{formatDate(reservation.check_in)}</td><td>{formatDate(reservation.check_out)}</td><td><Status value={reservation.status} /></td><td><Status value={paymentStatus} /></td><td><Link className="table-action-link" to="/reservations" aria-label={`Manage booking ${reservation.booking_code}`}>Manage <ArrowRight size={13} /></Link></td></tr>;
        })}</tbody></table></div> : <EmptyState title={resources.reservations.length ? "No matching reservations" : "No reservations yet"} description={resources.reservations.length ? "Try another search or status filter." : "New bookings will appear here once they are added."} compact />}
      </div>}
    </section>

    <div className="dashboard-lower-grid">
      <section className="overview-section performance-panel">
        <div className="section-intro"><div><span className="section-kicker">A CLEARER PICTURE</span><h2>Hotel performance</h2><p>Room occupancy and recent booking activity.</p></div><Link className="section-link" to="/reports">Reports <ArrowRight size={15} /></Link></div>
        <div className="performance-summary"><div className="occupancy-ring" style={{ "--occupancy": `${occupancy}%` }}><div><strong>{occupancy}%</strong><small>OCCUPIED</small></div></div><div className="performance-kpis"><div><span>Collected revenue</span><strong>{money(data.revenue)}</strong><small>Payments recorded to date</small></div><div><span>Room inventory</span><strong>{data.available_rooms} <small>/ {data.total_rooms}</small></strong><small>Currently available</small></div></div></div>
        <div className="monthly-chart-heading"><div><strong>Six-month performance</strong><span>Reservations by arrival · payments by month received</span></div><span className="chart-legend"><i /> Revenue <i className="legend-bookings" /> Bookings</span></div>
        {months.some((month) => month.revenue > 0 || month.bookings > 0) ? <div className="monthly-chart">{months.map((month) => <div className="month-column" key={month.key}><div className="month-bars"><span className="month-booking-bar" style={{ height: `${Math.max(3, month.bookings * 70 / Math.max(1, ...months.map((item) => item.bookings)))}%` }} title={`${month.bookings} bookings`} /><span className="month-revenue-bar" style={{ height: `${Math.max(3, month.revenue * 100 / Math.max(1, ...months.map((item) => item.revenue)))}%` }} title={`${money(month.revenue)} revenue`} /></div><small>{month.label}</small><b>{month.bookings}</b></div>)}</div> : <EmptyState title="Performance data will appear here" description="Monthly trends will populate as reservations and payments are recorded." compact />}
      </section>
      <section className="overview-section activity-panel">
        <div className="section-intro"><div><span className="section-kicker">THE LATEST</span><h2>Recent activity</h2><p>Updates from customer, payment, and room operations.</p></div></div>
        {Object.keys(resourceLoading).some((key) => resourceLoading[key]) ? <Loading /> : Object.values(resourceErrors).some(Boolean) ? <div className="activity-data-note">Some activity sources could not be loaded.</div> : activityItems.length ? <div className="activity-list">{activityItems.slice(0, 6).map((item) => {
          const Icon = item.icon;
          return <Link className="activity-item" to={item.to} key={item.key}><span className={`activity-icon ${item.kind}`}><Icon size={16} /></span><span className="activity-copy"><strong>{item.title}</strong><small>{item.description}</small></span><time>{formatRelativeTime(item.date)}</time></Link>;
        })}</div> : <EmptyState title="No recent activity" description="Customer registrations, payments, and room tasks will show here." compact />}
      </section>
    </div>

    <footer className="dashboard-footer"><Link to="/" className="footer-brand"><span className="brand-mark">S</span> staywise</Link><p>Thoughtful tools for exceptional hotel operations.</p><nav aria-label="Footer navigation"><Link to="/rooms">Rooms</Link><Link to="/reservations">Reservations</Link><Link to="/reports">Reports</Link></nav><span>For account or support assistance, contact your hotel administrator.</span></footer>
  </div>;
}

const roomImages = [
  "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=960&q=85",
  "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=960&q=85",
  "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=960&q=85",
];

function StaffDashboard({ user, data, resources, errors, loading }) {
  const actions = [
    { label: "My room tasks", description: "Review assigned housekeeping", icon: ClipboardCheck, to: "/housekeeping" },
    { label: "Room overview", description: "See rooms assigned to you", icon: BedDouble, to: "/rooms" },
  ];
  return <div className="dashboard-home">
    <section className="dashboard-hero"><div className="dashboard-hero-copy"><span className="hero-eyebrow"><Sparkles size={14} /> YOUR WORKSPACE</span><h1>Welcome back, {user.name?.split(" ")[0] || "there"}.</h1><p>Your assigned room tasks and reported maintenance issues, together in one place.</p><div className="hero-actions"><Link className="hero-button hero-button-primary" to="/housekeeping">View my tasks <ArrowRight size={16} /></Link><Link className="hero-button hero-button-quiet" to="/maintenance">Report an issue</Link></div></div><div className="hero-caption"><span className="hero-caption-dot" /> STAFF WORKSPACE</div></section>
    <div className="overview-stat-grid staff-overview-stats"><article className="overview-stat"><div className="overview-stat-icon navy"><ClipboardCheck size={18} /></div><div className="overview-stat-content"><span>Assigned tasks</span><strong>{data.assigned_tasks}</strong><small>Housekeeping in your queue</small></div></article><article className="overview-stat"><div className="overview-stat-icon gold"><Settings size={18} /></div><div className="overview-stat-content"><span>Open issues</span><strong>{data.open_maintenance}</strong><small>Maintenance you reported</small></div></article></div>
    <section className="overview-section"><div className="section-intro"><div><span className="section-kicker">YOUR WORKSPACE</span><h2>Quick actions</h2></div></div><div className="quick-action-grid staff-quick-actions">{actions.map(({ label, description, icon: Icon, to }) => <Link className="quick-action" to={to} key={label}><span className="quick-action-icon"><Icon size={19} /></span><span className="quick-action-copy"><strong>{label}</strong><small>{description}</small></span><ArrowRight className="quick-action-arrow" size={16} /></Link>)}</div></section>
    <section className="overview-section"><div className="section-intro"><div><span className="section-kicker">ROOM OPERATIONS</span><h2>My housekeeping tasks</h2><p>Rooms and tasks assigned to your account.</p></div><Link className="section-link" to="/housekeeping">All tasks <ArrowRight size={15} /></Link></div>    {loading.housekeeping ? <Loading /> : errors.housekeeping ? <div className="alert">{errors.housekeeping}</div> : resources.housekeeping.length ? <div className="panel reservations-overview"><div className="table-wrap"><table className="overview-reservation-table"><thead><tr><th>Task</th><th>Room</th><th>Status</th><th>Notes</th><th>Created</th></tr></thead><tbody>{resources.housekeeping.slice(0, 8).map((task) => <tr key={task.id}><td className="booking-id">#{task.id}</td><td>Room {task.room_id}</td><td><Status value={task.status} /></td><td>{task.notes || "—"}</td><td>{formatDate(task.created_at)}</td></tr>)}</tbody></table></div></div> : <EmptyState title="No assigned tasks" description="Housekeeping tasks assigned to you will appear here." compact />}</section>
    {errors.rooms && <div className="alert">{errors.rooms}</div>}
    <footer className="dashboard-footer"><Link to="/" className="footer-brand"><span className="brand-mark">S</span> staywise</Link><p>Thoughtful tools for exceptional hotel operations.</p><nav aria-label="Footer navigation"><Link to="/housekeeping">Housekeeping</Link><Link to="/rooms">Rooms</Link><Link to="/profile">My profile</Link></nav></footer>
  </div>;
}

function buildMonthlyPerformance(reservations, payments) {
  const months = [];
  const now = new Date();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    months.push({ key, label: date.toLocaleDateString(undefined, { month: "short" }), bookings: 0, revenue: 0 });
  }
  const monthByKey = Object.fromEntries(months.map((month) => [month.key, month]));
  reservations.forEach((reservation) => {
    const month = monthByKey[String(reservation.check_in || "").slice(0, 7)];
    if (month && reservation.status !== "Cancelled") month.bookings += 1;
  });
  payments.forEach((payment) => {
    const month = monthByKey[String(payment.recorded_at || "").slice(0, 7)];
    if (month) month.revenue += Number(payment.amount || 0);
  });
  return months;
}

function buildRecentActivity(customers, payments, housekeeping) {
  const items = [
    ...customers.map((customer) => ({
      key: `customer-${customer.id}`, date: customer.created_at, icon: UserPlus, kind: "customer",
      title: "New customer registered", description: customer.full_name, to: "/customers",
    })),
    ...payments.map((payment) => ({
      key: `payment-${payment.id}`, date: payment.recorded_at, icon: CreditCard, kind: "payment",
      title: "Payment received", description: `${money(payment.amount)} · ${payment.method}`, to: "/payments",
    })),
    ...housekeeping.map((task) => ({
      key: `task-${task.id}`, date: task.completed_at || task.created_at,
      icon: task.status === "Completed" ? ClipboardCheck : BedDouble, kind: "housekeeping",
      title: task.status === "Completed" ? "Room cleaning completed" : "Housekeeping task updated",
      description: `Room ${task.room_id} · ${task.status}`, to: "/housekeeping",
    })),
  ];
  return items.filter((item) => item.date).sort((a, b) => new Date(b.date) - new Date(a.date));
}

function formatRelativeTime(value) {
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return formatDate(value);
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
}

const definitions = {
  rooms: {
    title: "Rooms", eyebrow: "PROPERTY", description: "Manage room inventory, availability, and room status.", endpoint: "/rooms", search: true,
    columns: [["number", "Room"], ["category.name", "Category"], ["floor", "Floor"], ["category.capacity", "Capacity"], ["category.base_price", "Rate / night"], ["status", "Status"]],
    fields: [["number", "Room number", "text"], ["category_id", "Category", "category"], ["floor", "Floor", "number"], ["status", "Status", "status"], ["description", "Description", "text"]],
  },
  categories: {
    title: "Room categories", eyebrow: "PROPERTY", description: "Set room types, rates, capacity, and guest amenities.", endpoint: "/categories",
    columns: [["name", "Category"], ["description", "Description"], ["base_price", "Base rate"], ["capacity", "Capacity"], ["amenities", "Amenities"]],
    fields: [["name", "Category name", "text"], ["description", "Description", "text"], ["base_price", "Base price / night", "number"], ["capacity", "Guest capacity", "number"], ["amenities", "Amenities (comma separated)", "text"]],
  },
  customers: {
    title: "Customers", eyebrow: "GUEST EXPERIENCE", description: "Guest profiles and contact details, in one place.", endpoint: "/customers", search: true,
    columns: [["full_name", "Guest"], ["email", "Email"], ["phone", "Phone"], ["address", "Address"], ["created_at", "Registered"]],
    fields: [["full_name", "Full name", "text"], ["email", "Email", "email"], ["phone", "Phone", "text"], ["address", "Address", "text"], ["id_document_type", "ID document type", "text"], ["id_document_reference", "ID reference (restricted)", "text"]],
  },
  reservations: {
    title: "Reservations", eyebrow: "FRONT DESK", description: "Create and manage bookings without room conflicts.", endpoint: "/reservations", search: true,
    columns: [["booking_code", "Booking"], ["customer.full_name", "Guest"], ["room.number", "Room"], ["check_in", "Check-in"], ["check_out", "Check-out"], ["total_amount", "Total"], ["status", "Status"]],
    fields: [["customer_id", "Customer", "customer"], ["category_id", "Room category", "category"], ["room_id", "Available room", "available-room"], ["check_in", "Check-in", "date"], ["check_out", "Check-out", "date"], ["guests", "Guests", "number"], ["status", "Booking status", "booking-status"]],
  },
  payments: {
    title: "Payments", eyebrow: "FINANCE", description: "Record payments and keep track of booking balances.", endpoint: "/payments",
    columns: [["id", "Payment"], ["reservation_id", "Reservation ID"], ["amount", "Amount"], ["method", "Method"], ["recorded_at", "Recorded"]],
    fields: [["reservation_id", "Reservation", "reservation"], ["amount", "Payment amount", "number"], ["method", "Payment method", "payment-method"]],
  },
  housekeeping: {
    title: "Housekeeping", eyebrow: "ROOM OPERATIONS", description: "Coordinate room cleaning and get rooms guest-ready.", endpoint: "/housekeeping",
    columns: [["id", "Task"], ["room_id", "Room"], ["assigned_to", "Assigned staff"], ["status", "Status"], ["notes", "Notes"], ["created_at", "Created"]],
    fields: [["room_id", "Room", "room"], ["assigned_to", "Staff member (optional)", "staff"], ["notes", "Task notes", "text"]],
  },
  staff: {
    title: "Staff", eyebrow: "TEAM", description: "Create staff accounts and manage team access.", endpoint: "/staff",
    columns: [["name", "Name"], ["email", "Email"], ["role", "Role"], ["is_active", "Account"]],
    fields: [["name", "Full name", "text"], ["email", "Email", "email"], ["password", "Temporary password", "password"], ["role", "Role", "staff-role"], ["phone", "Phone", "text"], ["job_title", "Job title", "text"]],
  },
  maintenance: {
    title: "Maintenance requests", eyebrow: "ROOM OPERATIONS", description: "Report room issues and track repair progress.", endpoint: "/maintenance",
    columns: [["id", "Request"], ["room_id", "Room"], ["description", "Issue"], ["status", "Status"], ["created_at", "Reported"]],
    fields: [["room_id", "Room", "room"], ["description", "Issue details", "text"]],
  },
  services: {
    title: "Additional services", eyebrow: "GUEST EXPERIENCE", description: "Set up extra services and rates for guest bookings.", endpoint: "/services",
    columns: [["name", "Service"], ["unit_price", "Price"]],
    fields: [["name", "Service name", "text"], ["unit_price", "Unit price", "number"]],
  },
};

function ResourcePage({ type }) {
  const config = definitions[type];
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [lookups, setLookups] = useState({});
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [serviceForm, setServiceForm] = useState(null);
  async function load() {
    setBusy(true); setError("");
    try {
      const params = search && config.search ? { search } : {};
      const { data } = await api.get(config.endpoint, { params });
      setRows(data);
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => { load(); }, [type, search]);
  useEffect(() => {
    const calls = [];
    if (type === "reservations" || (type === "rooms" && user.role !== "staff")) calls.push(["categories", api.get("/categories")]);
    if (type === "reservations") calls.push(["customers", api.get("/customers")]);
    if (type === "reservations") calls.push(["services", api.get("/services")]);
    if (type === "payments") calls.push(["reservations", api.get("/reservations")]);
    if (["housekeeping", "maintenance"].includes(type)) calls.push(["rooms", api.get("/rooms")]);
    if (type === "housekeeping" && user.role !== "staff") calls.push(["staff", api.get("/staff/housekeepers")]);
    if (type === "staff") calls.push(["staff", api.get("/staff")]);
    if (!calls.length) { setLookups({}); return; }
    Promise.all(calls.map(([, request]) => request)).then((results) => {
      setLookups(Object.fromEntries(calls.map(([key], index) => [key, results[index].data])));
    }).catch((e) => setError(errorMessage(e)));
  }, [type, user.role]);
  useEffect(() => {
    if (type !== "reservations" || editing === null || !form.check_in || !form.check_out) return;
    api.get("/availability", { params: { check_in: form.check_in, check_out: form.check_out, guests: form.guests || 1, category_id: form.category_id || undefined } })
      .then(({ data }) => setForm((current) => ({ ...current, _availableRooms: data })))
      .catch((e) => setError(errorMessage(e)));
  }, [type, editing, form.check_in, form.check_out, form.guests, form.category_id]);
  function startCreate() { setEditing("new"); setForm({ guests: 1, floor: 1, status: type === "reservations" ? "Confirmed" : "Available" }); setNotice(""); }
  function startEdit(row) { setEditing(row.id); setForm({ ...row, category_id: row.category_id ?? row.category?.id ?? row.room?.category_id }); setNotice(""); }
  useEffect(() => {
    if (location.state?.openCreate !== type) return;
    startCreate();
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key, type]);
  async function save(event) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const payload = { ...form };
      config.fields.forEach(([key, , kind]) => { if (kind === "number" || ["category_id", "customer_id", "room_id", "reservation_id", "assigned_to"].includes(key)) payload[key] = payload[key] === "" || payload[key] == null ? null : Number(payload[key]); });
      if (type === "reservations" && !payload.room_id) throw new Error("Select an available room.");
      await (editing === "new" ? api.post(config.endpoint, payload) : api.put(`${config.endpoint}/${editing}`, payload));
      setEditing(null); setNotice(editing === "new" ? "Record created successfully." : "Changes saved successfully."); load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  }
  async function reservationAction(row, action) {
    try {
      await api.post(`/reservations/${row.id}/${action}`);
      setNotice(action === "check-in" ? "Guest checked in." : action === "check-out" ? "Guest checked out; room sent to housekeeping." : "Reservation cancelled.");
      load();
    } catch (e) { setError(errorMessage(e)); }
  }
  async function housekeepingAction(row, status) {
    try { await api.patch(`/housekeeping/${row.id}`, null, { params: { task_status: status } }); setNotice(`Task marked ${status.toLowerCase()}.`); load(); }
    catch (e) { setError(errorMessage(e)); }
  }
  async function showInvoice(row) {
    try { const { data } = await api.get(`/reservations/${row.id}/invoice`); setInvoice(data); }
    catch (e) { setError(errorMessage(e)); }
  }
  async function deleteRecord(row) {
    if (!window.confirm(`Delete this ${type.slice(0, -1)}?`)) return;
    try { await api.delete(`${config.endpoint}/${row.id}`); setNotice("Record deleted."); load(); }
    catch (e) { setError(errorMessage(e)); }
  }
  async function resolveMaintenance(row) {
    try { await api.patch(`/maintenance/${row.id}`, null, { params: { request_status: "Resolved" } }); setNotice("Maintenance request resolved."); load(); }
    catch (e) { setError(errorMessage(e)); }
  }
  async function toggleStaff(row) {
    try { await api.patch(`/staff/${row.id}/active`, null, { params: { active: !row.is_active } }); load(); }
    catch (e) { setError(errorMessage(e)); }
  }
  async function saveBookingService(event) {
    event.preventDefault();
    try {
      await api.post(`/reservations/${serviceForm.reservation_id}/services`, {
        service_id: Number(serviceForm.service_id), quantity: Number(serviceForm.quantity),
      });
      setServiceForm(null);
      setNotice("Service added to reservation.");
    } catch (e) { setError(errorMessage(e)); }
  }
  function rowActions(row) {
    if (type === "reservations") return <>
      <button className="link-button" onClick={() => startEdit(row)} disabled={!["Pending", "Confirmed"].includes(row.status)}>Edit</button>
      {row.status === "Confirmed" && <button className="link-button" onClick={() => reservationAction(row, "check-in")}>Check in</button>}
      {row.status === "Checked-in" && <button className="link-button" onClick={() => reservationAction(row, "check-out")}>Check out</button>}
      {["Confirmed", "Checked-in"].includes(row.status) && <button className="link-button" onClick={() => setServiceForm({ reservation_id: row.id, service_id: "", quantity: 1 })}>Add service</button>}
      {row.status === "Checked-out" && <button className="link-button" onClick={() => showInvoice(row)}>Invoice</button>}
      {["Pending", "Confirmed"].includes(row.status) && <button className="link-button danger-text" onClick={() => reservationAction(row, "cancel")}>Cancel</button>}
    </>;
    if (type === "maintenance" && user.role === "admin" && row.status !== "Resolved") return <button className="link-button" onClick={() => resolveMaintenance(row)}>Resolve</button>;
    if (type === "housekeeping") return <>
      {row.status !== "In Progress" && row.status !== "Completed" && <button className="link-button" onClick={() => housekeepingAction(row, "In Progress")}>Start</button>}
      {row.status !== "Completed" && <button className="link-button" onClick={() => housekeepingAction(row, "Completed")}>Complete</button>}
    </>;
    if (["rooms", "categories", "customers"].includes(type) && user.role === "admin") return <>
      <button className="link-button" onClick={() => startEdit(row)}>Edit</button>
      <button className="link-button danger-text" onClick={() => deleteRecord(row)}>Delete</button>
    </>;
    if (type === "staff" && user.role === "admin") return <button className="link-button" onClick={() => toggleStaff(row)}>{row.is_active ? "Deactivate" : "Activate"}</button>;
    return <span className="muted">—</span>;
  }
  const canCreate = user.role === "admin" || (["customers", "reservations", "payments"].includes(type) && user.role === "receptionist") || (type === "housekeeping" && user.role === "receptionist") || type === "maintenance";
  const addLabel = { categories: "category", customers: "customer", reservations: "reservation", housekeeping: "task", payments: "payment", staff: "staff", maintenance: "maintenance request", services: "service" }[type] || "room";
  return <>
    <PageHeading eyebrow={config.eyebrow} title={config.title} description={config.description} action={canCreate && <button className="button primary" onClick={startCreate}>＋ Add {addLabel}</button>} />
    {notice && <div className="notice"><span>✓</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}
    {error && <div className="alert">{error}<button onClick={() => setError("")}>×</button></div>}
    <section className="panel table-panel">
      <div className="table-toolbar">{config.search ? <label className="searchbox"><Search size={16} /><input placeholder={`Search ${config.title.toLowerCase()}...`} value={search} onChange={(e) => setSearch(e.target.value)} /></label> : <span className="result-count">{rows.length} records</span>}<button className="button secondary small" onClick={load}>↻ Refresh</button></div>
      {busy ? <Loading /> : rows.length === 0 ? <EmptyState title={`No ${config.title.toLowerCase()} yet`} description="Records will appear here once they are added." /> : <div className="table-wrap"><table><thead><tr>{config.columns.map(([, label]) => <th key={label}>{label}</th>)}<th className="actions-head">Actions</th></tr></thead><tbody>
        {rows.map((row) => <tr key={row.id}>{config.columns.map(([path, label]) => <td key={path}>{renderCell(readPath(row, path), path)}</td>)}<td className="row-actions">{rowActions(row)}</td></tr>)}
      </tbody></table></div>}
    </section>
    {editing !== null && <Modal title={`${editing === "new" ? "Add" : "Edit"} ${config.title.slice(0, -1).toLowerCase()}`} onClose={() => setEditing(null)}><form className="modal-form" onSubmit={save}>
      {config.fields.map(([key, label, kind]) => <label key={key}>{label}{renderInput({ key, kind, value: form[key], onChange: (value) => setForm({ ...form, [key]: value, ...(key === "category_id" ? { room_id: "", _availableRooms: [] } : {}) }), lookups, type, form, setForm })}</label>)}
      <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setEditing(null)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? "Saving..." : "Save record"}</button></div>
    </form></Modal>}
    {invoice && <Modal title={`Invoice ${invoice.invoice_number}`} onClose={() => setInvoice(null)}><div className="invoice-view"><div className="invoice-meta"><span>Guest<strong>{invoice.customer}</strong></span><span>Booking<strong>{invoice.booking_code}</strong></span><span>Room<strong>{invoice.room_number} · {invoice.room_category}</strong></span></div><div className="invoice-line"><span>Room charges</span><strong>{money(invoice.room_charges)}</strong></div>{invoice.services.map((service, index) => <div className="invoice-line" key={`${service.name}-${index}`}><span>{service.name} × {service.quantity}</span><strong>{money(service.amount)}</strong></div>)}<div className="invoice-line"><span>Additional charges</span><strong>{money(invoice.additional_charges)}</strong></div><div className="invoice-line"><span>Taxes</span><strong>{money(invoice.tax)}</strong></div><div className="invoice-total"><span>Total</span><strong>{money(invoice.total)}</strong></div><div className="invoice-line"><span>Paid</span><strong>{money(invoice.amount_paid)}</strong></div><div className="invoice-line balance-line"><span>Balance due</span><strong>{money(invoice.balance)}</strong></div><button className="button secondary wide" onClick={() => window.print()}>Print invoice</button></div></Modal>}
    {serviceForm && <Modal title="Add a service" onClose={() => setServiceForm(null)}><form className="modal-form" onSubmit={saveBookingService}><label>Service<select required value={serviceForm.service_id} onChange={(e) => setServiceForm({ ...serviceForm, service_id: e.target.value })}><option value="">Select a service...</option>{(lookups.services || []).map((service) => <option key={service.id} value={service.id}>{service.name} · {money(service.unit_price)}</option>)}</select></label><label>Quantity<input type="number" min="1" max="100" required value={serviceForm.quantity} onChange={(e) => setServiceForm({ ...serviceForm, quantity: e.target.value })} /></label><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setServiceForm(null)}>Cancel</button><button className="button primary">Add to booking</button></div></form></Modal>}
  </>;
}

function renderInput({ key, kind, value, onChange, lookups, type, form, setForm }) {
  const set = (e) => onChange(e.target.value);
  if (kind === "category" || kind === "customer" || kind === "room" || kind === "staff" || kind === "reservation" || kind === "available-room") {
    let options = kind === "category" ? lookups.categories : kind === "customer" ? lookups.customers : kind === "room" ? lookups.rooms : kind === "staff" ? lookups.staff : kind === "reservation" ? lookups.reservations : [];
    if (kind === "available-room") options = form._availableRooms || [];
    return <select required={kind !== "staff"} value={value ?? ""} onChange={set}><option value="">Select...</option>{options.map((item) => <option key={item.id} value={item.id}>{kind === "category" ? item.name : kind === "customer" ? `${item.full_name} · ${item.phone}` : kind === "room" || kind === "available-room" ? `Room ${item.number} · ${item.category?.name || ""}` : kind === "reservation" ? `${item.booking_code} · ${item.customer?.full_name}` : item.name}</option>)}</select>;
  }
  const choices = { status: ["Available", "Occupied", "Reserved", "Cleaning", "Maintenance"], "booking-status": ["Pending", "Confirmed"], "payment-method": ["Cash", "Card", "UPI"], "staff-role": ["staff", "receptionist"] }[kind];
  if (choices) return <select required value={value ?? ""} onChange={set}><option value="">Select...</option>{choices.map((choice) => <option key={choice}>{choice}</option>)}</select>;
  const optional = ["description", "address", "notes", "amenities", "id_document_type", "id_document_reference", "assigned_to"].includes(key) || (key === "email" && type === "customers");
  return <input type={kind} min={kind === "number" ? "0" : undefined} step={kind === "number" ? "0.01" : undefined} required={["text", "number", "date", "email", "password"].includes(kind) && !optional} value={value ?? ""} onChange={set} />;
}

function CheckInOutPage() {
  return <>
    <PageHeading eyebrow="FRONT DESK" title="Check-in & check-out" description="Guest arrivals and departures are managed from reservations." />
    <div className="info-banner"><ClipboardCheck size={18} /><div><strong>Use your reservations list to process arrivals and departures.</strong><p>Confirmed bookings can be checked in on or after arrival. Check-out creates the final invoice and shows any outstanding balance.</p></div><Link to="/reservations" className="text-link">Open reservations →</Link></div>
    <ResourcePage type="reservations" />
  </>;
}

function Reports() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [dates, setDates] = useState({ start: "", end: "" });
  async function load() { try { const { data: report } = await api.get("/reports/summary", { params: dates }); setData(report); setError(""); } catch (e) { setError(errorMessage(e)); } }
  useEffect(() => { load(); }, []);
  function exportCSV() {
    if (!data) return;
    const records = [["Booking", "Customer", "Status", "Check-in", "Check-out", "Amount"], ...data.reservations.map((row) => [row.booking_code, row.customer, row.status, row.check_in, row.check_out, row.amount])];
    const csv = records.map((record) => record.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "hotel-bookings-report.csv"; link.click();
    URL.revokeObjectURL(url);
  }
  return <><PageHeading eyebrow="INSIGHTS" title="Reports & analytics" description="A clear view of bookings, collected revenue, and room operations." action={<div className="heading-actions"><button className="button secondary" onClick={exportCSV}>⇩ Export CSV</button><button className="button secondary" onClick={() => window.print()}>Print / PDF</button></div>} />
    <section className="panel report-filter"><label>From<input type="date" value={dates.start} onChange={(e) => setDates({ ...dates, start: e.target.value })} /></label><label>To<input type="date" value={dates.end} onChange={(e) => setDates({ ...dates, end: e.target.value })} /></label><button className="button primary" onClick={load}>Apply filters</button><button className="button secondary" onClick={() => { setDates({ start: "", end: "" }); setTimeout(load, 0); }}>Reset</button></section>
    {error && <div className="alert">{error}</div>}{!data ? <Loading /> : <><div className="report-stats"><Stat label="Bookings in period" value={data.bookings} /><Stat label="Revenue collected" value={money(data.revenue)} /><Stat label="Rooms tracked" value={Object.values(data.occupancy).reduce((a, b) => a + b, 0)} /></div><div className="dashboard-grid report-grid"><section className="panel"><div className="panel-heading"><div><h2>Room status</h2><p>Current room distribution</p></div></div><div className="bars">{Object.entries(data.occupancy).map(([label, value]) => <div className="bar-row" key={label}><span>{label}</span><div className="bar-track"><i style={{ width: `${Math.min(100, value * 100 / Math.max(1, ...Object.values(data.occupancy)))}%` }} /></div><strong>{value}</strong></div>)}</div></section><section className="panel"><div className="panel-heading"><div><h2>Booking activity</h2><p>Reservations matching your filters</p></div></div><BookingsTable rows={data.reservations.map((r) => ({ ...r, total_amount: r.amount }))} compact /></section></div></>}</>;
}

function Profile() {
  const { user } = useAuth();
  return <><PageHeading eyebrow="ACCOUNT" title="My profile" description="Your account details and access level." /><section className="panel profile-card"><div className="profile-large">{user.name?.slice(0, 1).toUpperCase()}</div><div><h2>{user.name}</h2><p>{user.email}</p><span className="status-pill">{user.role}</span></div><div className="profile-meta"><span>Account status</span><strong>{user.is_active ? "Active" : "Inactive"}</strong></div><div className="profile-meta"><span>User ID</span><strong>#{user.id}</strong></div></section></>;
}

function Stat({ label, value }) { return <article className="report-stat"><span>{label}</span><strong>{value}</strong></article>; }
function BookingsTable({ rows = [], compact = false }) {
  if (!rows.length) return <EmptyState title="No bookings yet" description="New reservations will show up here." compact={compact} />;
  return <div className="table-wrap"><table><thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Arrival</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id || row.booking_code}><td className="booking-id">{row.booking_code}</td><td>{row.customer?.full_name || row.customer}</td><td>{row.room?.number || row.room || "—"}</td><td>{formatDate(row.check_in)}</td><td><Status value={row.status} /></td></tr>)}</tbody></table></div>;
}
function Status({ value }) { return <span className={`status-pill status-${String(value).toLowerCase().replace(/[^a-z]+/g, "-")}`}>{value}</span>; }
function Modal({ title, onClose, children }) { return <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><section className="modal"><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose}><X size={18} /></button></div>{children}</section></div>; }
function Loading() { return <div className="loading"><div className="spinner" /><span>Loading your data...</span></div>; }
function EmptyState({ title, description, compact }) { return <div className={`empty-state ${compact ? "compact" : ""}`}><div className="empty-icon"><CalendarDays size={20} /></div><strong>{title}</strong><p>{description}</p></div>; }
function readPath(value, path) { return path.split(".").reduce((result, part) => result?.[part], value); }
function renderCell(value, path) {
  if (value == null || value === "") return <span className="muted">—</span>;
  if (path === "status") return <Status value={value} />;
  if (path.includes("price") || path === "total_amount" || path === "amount") return money(value);
  if (path.includes("created_at")) return formatDate(value);
  if (path === "is_active") return <Status value={value ? "Active" : "Inactive"} />;
  return String(value);
}
function money(value) { return new Intl.NumberFormat(undefined, { style: "currency", currency: import.meta.env.VITE_CURRENCY || "INR", maximumFractionDigits: 2 }).format(Number(value || 0)); }
function formatDate(value) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); }

export default function App() {
  return <AuthProvider><Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route element={<Protected />}><Route element={<StaffOnly />}><Route element={<Shell />}>
      <Route path="dashboard" element={<Dashboard />} />
      <Route path="rooms" element={<ResourcePage type="rooms" />} />
      <Route path="categories" element={<ResourcePage type="categories" />} />
      <Route path="customers" element={<ResourcePage type="customers" />} />
      <Route path="reservations" element={<ResourcePage type="reservations" />} />
      <Route path="check-in-out" element={<CheckInOutPage />} />
      <Route path="payments" element={<ResourcePage type="payments" />} />
      <Route path="housekeeping" element={<ResourcePage type="housekeeping" />} />
      <Route path="maintenance" element={<ResourcePage type="maintenance" />} />
      <Route path="services" element={<ResourcePage type="services" />} />
      <Route path="staff" element={<ResourcePage type="staff" />} />
      <Route path="reports" element={<Reports />} />
      <Route path="profile" element={<Profile />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Route></Route></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider>;
}
