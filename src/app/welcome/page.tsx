import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleCheck,
  Compass,
  MapPin,
  ReceiptText,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Brand } from "@/components/Brand";

export default function WelcomePage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Brand />
        <nav className="landing-nav" aria-label="Landing page navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#smart-settlement">Smart settlement</a>
          <Link href="/">Open workspace <ArrowRight size={14} /></Link>
        </nav>
        <Link className="button button-primary landing-header-cta" href="/?new=trip">Create a trip <ArrowUpRight size={16} /></Link>
      </header>

      <section className="landing-hero">
        <svg className="topographic-lines" viewBox="0 0 1440 760" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-120 210C55 20 162 44 260 155s167 107 264 21S692 15 790 89s153 173 269 140 175-183 323-168 203 103 259 192" />
          <path d="M-124 243C52 54 164 76 260 188s166 108 264 22S693 48 790 122s153 173 269 140 175-183 323-168 203 103 259 192" />
          <path d="M-128 279C48 90 166 109 260 223s166 108 264 22S694 84 790 158s153 173 269 140 175-183 323-168 203 103 259 192" />
          <path d="M-132 317C44 128 168 147 260 261s166 108 264 22S695 122 790 196s153 173 269 140 175-183 323-168 203 103 259 192" />
          <path d="M-136 358C40 169 170 188 260 302s166 108 264 22S696 163 790 237s153 173 269 140 175-183 323-168 203 103 259 192" />
        </svg>
        <div className="landing-hero-inner">
          <div className="landing-hero-copy">
            <div className="landing-eyebrow"><span /> GROUP TRAVEL, WITHOUT THE TAB SPREADSHEET</div>
            <h1>One trip.<br /><em>Every expense.</em><br />Zero confusion.</h1>
            <p>Split the bills, see the whole picture and settle up in fewer steps. TripSplit keeps the money clear, so the memories can take over.</p>
            <div className="landing-hero-actions">
              <Link className="button button-primary button-large" href="/?new=trip">Create a trip <ArrowRight size={17} /></Link>
              <Link className="landing-secondary-link" href="/?trip=demo-arunachal"><span className="play-dot">▶</span> Explore the Arunachal demo</Link>
            </div>
            <div className="landing-proof-points">
              <span><Check size={14} /> Exact paisa splits</span>
              <span><Check size={14} /> GST-aware receipts</span>
              <span><Check size={14} /> Private trip keys</span>
            </div>
          </div>
          <div className="landing-preview-wrap">
            <div className="landing-preview-glow" />
            <div className="preview-map-pin pin-one"><MapPin size={16} /><span>Tawang</span></div>
            <div className="preview-map-pin pin-two"><MapPin size={16} /><span>Bomdila</span></div>
            <div className="product-preview-card" aria-label="Preview of the Arunachal sample trip dashboard">
              <div className="preview-card-top">
                <div><span className="preview-label">SAMPLE TRIP · ARUNACHAL</span><strong>Mountain roads & momos</strong></div>
                <span className="preview-kebab">···</span>
              </div>
              <div className="preview-spend-row">
                <div><span className="preview-label">TRIP SPENDING</span><strong>₹2,410</strong><small>3 shared expenses</small></div>
                <div className="preview-mini-chart"><i /><i /><i /><i /><i /><i /><i /></div>
              </div>
              <div className="preview-friends-row">
                <div className="preview-friend-avatars"><span>A</span><span>B</span><span>C</span><span>D</span></div>
                <span>4 travellers</span>
                <span className="preview-date">12 — 17 MAR</span>
              </div>
              <div className="preview-separator" />
              <div className="preview-settlement-title"><span><Sparkles size={14} /> SMARTEST WAY TO SETTLE</span><small>3 payments</small></div>
              <div className="preview-payment-row"><span className="preview-payment-person"><i>D</i> Diya</span><ArrowRight size={15} /><span className="preview-payment-person"><i>A</i> Aarav</span><strong>₹88</strong></div>
              <div className="preview-payment-row"><span className="preview-payment-person"><i>D</i> Diya</span><ArrowRight size={15} /><span className="preview-payment-person"><i>B</i> Bhavya</span><strong>₹288</strong></div>
              <div className="preview-payment-row"><span className="preview-payment-person"><i>D</i> Diya</span><ArrowRight size={15} /><span className="preview-payment-person"><i>C</i> Charan</span><strong>₹498</strong></div>
              <div className="preview-card-footer"><span><CircleCheck size={14} /> Numbers balance to the last paisa</span><span>VIEW PLAN <ArrowUpRight size={12} /></span></div>
            </div>
            <div className="preview-floating-note"><span className="floating-note-icon"><Wallet size={15} /></span><span><strong>Everyone’s share, clear.</strong><small>No awkward spreadsheet maths.</small></span><span className="floating-note-check"><Check size={14} /></span></div>
          </div>
        </div>
        <a className="landing-scroll-hint" href="#how-it-works"><span /> A better kind of travel math</a>
      </section>

      <section className="landing-how" id="how-it-works">
        <div className="landing-section-heading">
          <span className="landing-eyebrow"><span /> EASY AS THE ITINERARY</span>
          <h2>Less “who paid?”<br /><em>More “where next?”</em></h2>
          <p>Keep the group in sync from the first shared cab to the last cup of chai.</p>
        </div>
        <div className="landing-steps">
          <article><span className="landing-step-number">01</span><span className="landing-step-icon"><Users size={20} /></span><h3>Bring your people</h3><p>Create a trip, add the crew and make a home for the journey.</p></article>
          <article><span className="landing-step-number">02</span><span className="landing-step-icon"><ReceiptText size={20} /></span><h3>Log what you share</h3><p>Split a whole bill or itemize a restaurant receipt with GST.</p></article>
          <article><span className="landing-step-number">03</span><span className="landing-step-icon"><ArrowDownLeft size={20} /></span><h3>Settle with less</h3><p>See who owes whom, with a shorter plan and exact amounts.</p></article>
        </div>
      </section>

      <section className="landing-settle-section" id="smart-settlement">
        <div className="landing-settle-copy">
          <span className="landing-eyebrow"><span /> A LITTLE LESS BACK-AND-FORTH</span>
          <h2>Goodbye, payment<br /><em>ping-pong.</em></h2>
          <p>TripSplit looks at the trip as a whole. Instead of paying for every bill separately, friends send money directly to whoever is owed.</p>
          <Link className="landing-secondary-link" href="/?trip=demo-arunachal">Walk through the sample <ArrowRight size={15} /></Link>
        </div>
        <div className="landing-settle-visual">
          <div className="settle-visual-top"><span><Compass size={15} /> SAMPLE SETTLEMENT</span><span className="visual-exact-pill"><Check size={12} /> BALANCED</span></div>
          <div className="settle-visual-equation"><span>₹88</span><i>+</i><span>₹288</span><i>+</i><span>₹498</span><b>=</b><strong>₹874</strong></div>
          <div className="settle-visual-divider" />
          <div className="settle-visual-flow">
            <span className="visual-debtor">D<span>Diya</span></span>
            <div className="visual-flow-lines"><i /><i /><i /></div>
            <div className="visual-creditors"><span>Aarav <b>₹88</b></span><span>Bhavya <b>₹288</b></span><span>Charan <b>₹498</b></span></div>
          </div>
          <div className="settle-visual-bottom"><span>ONE DEBTOR</span><span>THREE DIRECT PAYMENTS</span><span>NO MIDDLEMAN</span></div>
        </div>
      </section>

      <section className="landing-cta">
        <div className="cta-star cta-star-one">✳</div><div className="cta-star cta-star-two">✦</div>
        <span className="landing-eyebrow"><span /> THE GROUP CHAT CAN RELAX</span>
        <h2>Make room for<br /><em>the good stories.</em></h2>
        <p>Start your trip ledger in a minute. The math can take it from here.</p>
        <Link className="button button-cream button-large" href="/?new=trip">Create your trip <ArrowRight size={17} /></Link>
        <span className="landing-cta-note"><Check size={13} /> Private by access key · No payment account needed</span>
      </section>

      <footer className="landing-footer">
        <Brand compact />
        <span>Travel together. Settle smarter.</span>
        <span>Built for the miles between here and there.</span>
      </footer>
    </main>
  );
}
