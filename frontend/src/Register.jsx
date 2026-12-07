import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, UserPlus } from "lucide-react";
import { useAuth } from "./auth";
import { errorMessage } from "./api";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role === "customer" ? "/" : "/dashboard"} replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      });
      navigate("/", { replace: true, state: { registrationComplete: true } });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  function toggleVisibility(field) {
    setVisible((current) => ({ ...current, [field]: !current[field] }));
  }

  return <main className="login-page auth-page">
    <section className="login-art register-art">
      <Link to="/" className="brand"><span className="brand-mark">S</span><span>staywise</span></Link>
      <div className="login-message"><span className="eyebrow">A WARMER WELCOME STARTS HERE</span><h1>Make room<br />for better stays.</h1><p>Create your guest account to keep your details ready for your next visit.</p></div>
      <div className="login-foot"><Link to="/">← Back to home</Link></div>
    </section>
    <section className="login-form-wrap register-form-wrap">
      <form className="login-form register-form" onSubmit={submit}>
        <div className="login-icon"><UserPlus size={23} /></div>
        <h2>Create your account</h2><p className="muted">Set up your Staywise guest profile.</p>
        {error && <div className="alert auth-message" role="alert">{error}</div>}
        <label>Full name<input type="text" name="full_name" autoComplete="name" minLength="2" maxLength="150" required value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} placeholder="Your full name" /></label>
        <label>Email address<input type="email" name="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
        <label>Phone number<input type="tel" name="phone" autoComplete="tel" minLength="7" maxLength="40" pattern="[+]?[0-9 ()-]{7,40}" title="Enter a phone number using digits, spaces, parentheses, or hyphens." required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+1 555 010 1234" /></label>
        <label>Password<span className="auth-password-field"><input type={visible.password ? "text" : "password"} name="password" autoComplete="new-password" minLength="8" maxLength="128" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="At least 8 characters" /><button type="button" className="password-toggle" aria-label={visible.password ? "Hide password" : "Show password"} onClick={() => toggleVisibility("password")}>{visible.password ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
        <label>Confirm password<span className="auth-password-field"><input type={visible.confirmPassword ? "text" : "password"} name="confirm_password" autoComplete="new-password" minLength="8" maxLength="128" required value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} placeholder="Re-enter your password" /><button type="button" className="password-toggle" aria-label={visible.confirmPassword ? "Hide confirmation password" : "Show confirmation password"} onClick={() => toggleVisibility("confirmPassword")}>{visible.confirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
        <button className="button primary wide auth-submit" disabled={busy}>{busy ? "Creating account..." : "Create account"} <ArrowRight size={16} /></button>
        <p className="login-hint">Already have an account? <Link to="/login">Login</Link></p>
      </form>
    </section>
  </main>;
}
