import {
  ArrowRight,
  AudioLines,
  Check,
  Heart,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import SiteHeader from '../components/SiteHeader.jsx'

const features = [
  {
    icon: AudioLines,
    title: 'Made for your voice',
    description: 'Ask in Telugu, Hindi, or Indian English. Get clear answers you can hear and read.',
  },
  {
    icon: ShieldCheck,
    title: 'Know before you go',
    description: 'See the facilities that matter to you, with transparent scores and verification status.',
  },
  {
    icon: MapPin,
    title: 'Find your way',
    description: 'Explore nearby public places and get guidance designed around your access needs.',
  },
]

function LandingPage() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader />

      <main id="main-content">
        <section className="hero-section">
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> ACCESSIBILITY, ON YOUR TERMS</div>
              <h1>Go places with <span>confidence.</span></h1>
              <p className="hero-description">
                Find public places that work for you. Ask by voice, check the facilities that matter,
                and plan your visit with more peace of mind.
              </p>
              <div className="hero-actions">
                <Link className="button button-primary" to="/dashboard">
                  Explore the demo <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <a className="button button-secondary" href="#how-it-works">
                  See how it works
                </a>
              </div>
              <p className="hero-note">
                <Heart size={16} aria-hidden="true" />
                Designed with care for every journey.
              </p>
            </div>

            <div className="hero-visual" aria-label="Illustration preview of the AccessAble assistant">
              <div className="visual-orbit orbit-one" />
              <div className="visual-orbit orbit-two" />
              <div className="visual-spark spark-one"><Sparkles size={18} /></div>
              <Link className="assistant-card-link" to="/assistant">
                <div className="assistant-card">
                  <div className="assistant-card-head">
                    <div className="assistant-avatar"><AudioLines size={21} /></div>
                    <div>
                      <strong>Your AccessAble assistant</strong>
                      <span>Here to help you explore</span>
                    </div>
                    <span className="online-dot" aria-label="Ready" />
                  </div>
                  <div className="assistant-message">
                    <span className="message-label">YOU</span>
                    <p>Find a place that’s easier to get around.</p>
                  </div>
                  <div className="assistant-response">
                    <span className="message-label">ACCESSABLE</span>
                    <p>Of course. Tell me what you need, and we’ll look together.</p>
                    <div className="response-audio" aria-hidden="true">
                      {Array.from({ length: 22 }, (_, index) => (
                        <span key={index} style={{ '--bar-height': `${10 + ((index * 13) % 20)}px` }} />
                      ))}
                    </div>
                  </div>
                  <div className="assistant-card-foot">
                    <span><Check size={14} /> Voice-first</span>
                    <span><Check size={14} /> Your preferences</span>
                    <span className="assistant-card-open">Open voice assistant <ArrowRight size={14} aria-hidden="true" /></span>
                  </div>
                </div>
              </Link>
              <div className="visual-caption">
                <span className="caption-icon"><MessageCircle size={16} /></span>
                <span><strong>Speak naturally</strong><small>Answers spoken and shown</small></span>
              </div>
            </div>
          </div>
          <div className="hero-bottom">
            <span>BUILT FOR REAL-WORLD ACCESS</span>
            <div className="hero-bottom-rule" />
            <span>STARTING IN ANDHRA PRADESH & TELANGANA</span>
          </div>
        </section>

        <section className="feature-section" id="features">
          <div className="section-heading">
            <span className="section-kicker">A LITTLE MORE INDEPENDENCE</span>
            <h2>Helpful at every step.</h2>
            <p>Practical information and a calmer way to plan the places you want to go.</p>
          </div>
          <div className="feature-grid">
            {features.map(({ icon: Icon, title, description }, index) => (
              <article className="feature-card" key={title}>
                <div className="feature-icon"><Icon size={22} aria-hidden="true" /></div>
                <span className="feature-number">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="how-inner">
            <div>
              <span className="section-kicker">SIMPLE BY DESIGN</span>
              <h2>Your journey starts with what you need.</h2>
            </div>
            <ol className="journey-steps">
              <li><span>01</span><div><strong>Tell us what matters</strong><p>Choose your access preferences and language.</p></div></li>
              <li><span>02</span><div><strong>Ask your way</strong><p>Speak or type what you’re looking for.</p></div></li>
              <li><span>03</span><div><strong>Go with confidence</strong><p>Compare facilities and plan your visit.</p></div></li>
            </ol>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <Link className="brand footer-brand" to="/">
          <span className="brand-mark" aria-hidden="true"><Heart size={18} /></span>
          <span>Access<span className="brand-highlight">Able</span></span>
        </Link>
        <p>Every journey deserves to feel possible.</p>
        <span className="footer-note">A Phase 2 interface preview</span>
      </footer>
    </div>
  )
}

export default LandingPage
