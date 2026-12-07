import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Shield } from "lucide-react";
import { useAuth } from "./auth";
import { errorMessage } from "./api";

export default function Login() {
  const { user, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === "customer" ? "/" : "/dashboard"} replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const signedInUser = await login(form.email, form.password, rememberMe);
      const fallback = signedInUser.role === "customer" ? "/" : "/dashboard";
      navigate(location.state?.from || fallback, { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return <main className="login-page auth-page">
    <section className="login-art">
      <Link to="/" className="brand"><span className="brand-mark">S</span><span>staywise</span></Link>
      <div className="login-message"><span className="eyebrow">WELCOME TO STAYWISE</span><h1>Your stay,<br />made simpler.</h1><p>Sign in to access your hotel workspace and guest services.</p></div>
      <div className="login-foot"><Link to="/">← Back to home</Link></div>
    </section>
    <section className="login-form-wrap">
      <form className="login-form" onSubmit={submit}>
        <div className="login-icon"><Shield size={23} /></div>
        <h2>Welcome back</h2><p className="muted">Sign in to continue to Staywise.</p>
        {error && <div className="alert auth-message" role="alert">{error}</div>}
        {message && <div className="auth-info-message" role="status">{message}</div>}
        <label>Email address<input type="email" name="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
        <label>Password<span className="auth-password-field"><input type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Enter your password" /><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
        <div className="login-options"><label className="remember-option"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />Remember me</label><button type="button" className="forgot-link" onClick={() => setMessage("For password reset assistance, please contact your hotel administrator. Self-service reset is not configured.")}>Forgot password?</button></div>
        <button className="button primary wide auth-submit" disabled={busy}>{busy ? "Signing in..." : "Login"} <ArrowRight size={16} /></button>
        <p className="login-hint">Don’t have an account? <Link to="/register">Register</Link></p>
      </form>
    </section>
  </main>;
}
