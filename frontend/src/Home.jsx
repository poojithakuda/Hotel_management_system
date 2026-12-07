import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight, BedDouble, CalendarCheck, Check, ChevronRight, Menu,
  Sparkles, Users, X,
} from "lucide-react";
import { useAuth } from "./auth";

const publicLinks = [
  ["Home", "#home"],
  ["Rooms", "#rooms"],
  ["About Us", "#about"],
  ["Services", "#services"],
  ["Contact", "#contact"],
];

export default function Home() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [registrationNotice, setRegistrationNotice] = useState("");

  useEffect(() => {
    if (!location.state?.registrationComplete) return;
    setRegistrationNotice("Your customer account is ready. Welcome to Staywise.");
    navigate("/", { replace: true, state: null });
  }, [location.key, navigate]);

  return <main className="public-home">
    <header className="public-header">
      <Link to="/" className="public-brand" aria-label="Staywise home"><span className="brand-mark">S</span><span>staywise</span></Link>
      <button className="public-menu-toggle" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      <nav className={`public-nav-links ${menuOpen ? "public-nav-open" : ""}`} aria-label="Main navigation">
        {publicLinks.map(([label, target]) => <a key={target} href={target} onClick={() => setMenuOpen(false)}>{label}</a>)}
      </nav>
      <div className={`public-nav-actions ${menuOpen ? "public-nav-actions-open" : ""}`}>
        {user ? <>
          {user.role !== "customer" && <Link className="public-login-link" to="/dashboard" onClick={() => setMenuOpen(false)}>Workspace</Link>}
          <button className="public-register-button" onClick={() => { logout(); setMenuOpen(false); }}>Sign out</button>
        </> : <>
          <Link className="public-login-link" to="/login" onClick={() => setMenuOpen(false)}>Login</Link>
          <Link className="public-register-button" to="/register" onClick={() => setMenuOpen(false)}>Register</Link>
        </>}
      </div>
    </header>

    {registrationNotice && <div className="registration-success" role="status"><Check size={17} />{registrationNotice}<button aria-label="Dismiss message" onClick={() => setRegistrationNotice("")}><X size={16} /></button></div>}

    <section className="public-hero" id="home">
      <div className="public-hero-image" role="img" aria-label="Elegant hotel lobby with warm natural light" />
      <div className="public-hero-content">
        <span className="public-eyebrow"><Sparkles size={14} /> A MORE THOUGHTFUL HOTEL EXPERIENCE</span>
        <h1>Every detail,<br />beautifully in place.</h1>
        <p>Discover a calmer way to plan your stay and connect with the people who make hospitality feel personal.</p>
        <div className="public-hero-actions"><a className="public-primary-button" href="#rooms">Explore rooms <ArrowRight size={16} /></a>{!user ? <Link className="public-secondary-button" to="/register">Create an account</Link> : user.role === "customer" ? <span className="public-account-note">Signed in as {user.name}</span> : <Link className="public-secondary-button" to="/dashboard">Open workspace</Link>}</div>
      </div>
      <div className="public-hero-note"><span /> A better stay starts here</div>
    </section>

    <section className="public-welcome" id="rooms">
      <div className="public-section-heading"><span className="public-eyebrow">YOUR STAY, MADE SIMPLE</span><h2>Room to feel at ease.</h2><p>Explore current room options and availability through your hotel workspace, or create an account to get started.</p></div>
      <div className="public-room-grid">
        <article className="public-room-card"><div className="public-room-photo room-photo-one" role="img" aria-label="Comfortable modern guest room" /><div className="public-room-copy"><span>ROOMS & AVAILABILITY</span><h3>Find the right room</h3><p>Review room details and availability with the hotel team.</p><Link to={user ? (user.role === "customer" ? "/#contact" : "/rooms") : "/register"}>{user?.role === "customer" ? "Contact the hotel team" : user ? "Explore rooms" : "Create an account"} <ChevronRight size={15} /></Link></div></article>
        <article className="public-room-card"><div className="public-room-photo room-photo-two" role="img" aria-label="Quiet, thoughtfully furnished hotel room" /><div className="public-room-copy"><span>PERSONAL SERVICE</span><h3>Made for your stay</h3><p>Keep your guest details together for a smoother arrival.</p><Link to={user ? (user.role === "customer" ? "/#contact" : "/customers") : "/register"}>{user?.role === "customer" ? "Contact the hotel team" : user ? "Manage guest profiles" : "Create an account"} <ChevronRight size={15} /></Link></div></article>
      </div>
    </section>

    <section className="public-about-section" id="about">
      <div className="public-about-mark"><span className="brand-mark">S</span><span>Hospitality, thoughtfully organized.</span></div>
      <div className="public-about-copy"><span className="public-eyebrow">ABOUT STAYWISE</span><h2>A more considered way to manage every stay.</h2><p>Staywise brings room operations, reservations, and guest services into one clear workspace, helping hotel teams spend less time searching and more time welcoming.</p><Link to={!user ? "/login" : user.role === "customer" ? "/#contact" : "/dashboard"}>{user?.role === "customer" ? "Contact the hotel team" : user ? "Open your workspace" : "Sign in to your workspace"} <ArrowRight size={15} /></Link></div>
    </section>

    <section className="public-services" id="services">
      <div className="public-section-heading"><span className="public-eyebrow">HERE FOR EVERY PART OF THE STAY</span><h2>Service that feels seamless.</h2><p>From the first reservation to the final checkout, keep the essentials close at hand.</p></div>
      <div className="public-service-grid">
        <article><span><CalendarCheck size={20} /></span><h3>Reservations</h3><p>Keep booking details and guest plans organized in one place.</p></article>
        <article><span><BedDouble size={20} /></span><h3>Room operations</h3><p>Give the team a clear view of room status and availability.</p></article>
        <article><span><Users size={20} /></span><h3>Guest profiles</h3><p>Make each arrival more personal with helpful guest details.</p></article>
      </div>
    </section>

    <section className="public-contact" id="contact"><div><span className="public-eyebrow">WE’RE HERE TO HELP</span><h2>Need a hand with your stay?</h2><p>For booking assistance or account support, contact the hotel team directly.</p></div>{user?.role === "customer" ? <span className="public-contact-note">Please contact your hotel directly for assistance.</span> : <Link className="public-primary-button" to={user ? "/dashboard" : "/login"}>{user ? "Open your workspace" : "Sign in for account support"} <ArrowRight size={16} /></Link>}</section>
    <footer className="public-footer"><Link to="/" className="public-brand"><span className="brand-mark">S</span><span>staywise</span></Link><span>Thoughtful tools for exceptional hospitality.</span><nav aria-label="Footer navigation"><a href="#about">About</a><a href="#services">Services</a><a href="#contact">Contact</a></nav><small>© {new Date().getFullYear()} Staywise. All rights reserved.</small></footer>
  </main>;
}
