import React from 'react';
import { ArrowRight, BadgeCheck, Banknote, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../ctx.jsx';
import { CATEGORIES } from '../../lib.js';
import { BidBoard } from './BidBoard.jsx';
import { Button, Icon, Reveal } from '../../ui.jsx';

export function Home() {
  const { user } = useApp();
  const postTo = user?.role === 'customer' ? '/requests/new' : user ? '/dashboard' : '/register';
  return (
    <main>
      <section className="hero">
        <div className="container hero-in">
          <div className="hero-copy">
            <h1>Tell us what's broken. Technicians bid to fix it.</h1>
            <p className="lead">
              Post a repair, compare offers from verified technicians near you, and pay cash only
              after the work is done.
            </p>
            <div className="hero-cta">
              <Button as={Link} to={postTo} icon={<Wrench size={18} />}>
                Post a repair
              </Button>
              <Button as={Link} to="/technicians" variant="secondary">
                Find a technician
              </Button>
            </div>
            <ul className="hero-points">
              <li>
                <BadgeCheck size={18} /> Technicians approved by our team
              </li>
              <li>
                <Banknote size={18} /> Nothing paid in advance
              </li>
            </ul>
          </div>
          <BidBoard />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal>
            <h2 className="section-title">What needs fixing?</h2>
          </Reveal>
          <div className="cat-grid">
            {CATEGORIES.map((c, i) => (
              <Reveal key={c.id} delay={i * 50}>
                <Link to={`/jobs?category=${c.id}`} className="cat">
                  <span className="cat-icon">
                    <Icon name={c.icon} size={24} />
                  </span>
                  <b>{c.name}</b>
                  <small>{c.hint}</small>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <Reveal>
            <h2 className="section-title">How a repair works here</h2>
          </Reveal>
          <ol className="steps">
            {[
              [
                'Post the problem',
                "Describe the fault, add photos and tell us your area. It's free.",
              ],
              [
                'Compare bids',
                'Verified technicians send a price, a time estimate and a warranty. Pick the one you like.',
              ],
              ['Meet and chat', 'Confirm a visit time and message your technician inside the app.'],
              [
                'Pay cash, get a warranty',
                'Pay when the job is done. Your warranty is recorded so you can claim a revisit.',
              ],
            ].map(([t, d], i) => (
              <Reveal as="li" key={t} delay={i * 90}>
                <span className="step-n">{i + 1}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal className="band">
            <div>
              <h2>Are you a technician?</h2>
              <p>
                Get verified, browse open jobs in your city and send bids. You keep what you earn,
                and customers can leave reviews that build your name.
              </p>
            </div>
            <Button
              as={Link}
              to={user ? '/jobs' : '/register'}
              variant="light"
              icon={<ArrowRight size={18} />}
            >
              {user ? 'Browse open jobs' : 'Join as a technician'}
            </Button>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
