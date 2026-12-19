'use client';

import { useState } from 'react';

/**
 * The D-Zone main-site footer, shared by the home page and the D-Zone shop.
 * `openModal` takes the home page's modal descriptors ({ type, title?, key? }).
 * `onHomeLink(hash)`, when given, handles the Quick Links (the shop closes
 * itself first, since those sections live on the home page).
 */
export default function DzoneFooter({ openModal, onSubscribed, onHomeLink, id }) {
  const [newsEmail, setNewsEmail] = useState('');
  const enquiry = (title) => (e) => {
    e.preventDefault();
    openModal({ type: 'enquiry', title });
  };
  const homeLink = (e) => {
    if (!onHomeLink) return;
    e.preventDefault();
    onHomeLink(e.currentTarget.getAttribute('href'));
  };

  return (
    <footer className="dz-footer" id={id}>
      <div className="dz-container">
        <div className="dz-footer-grid">
          <div className="dz-footer-brand">
            <img src="/assets/dzone-logo.png" alt="D-ZONE" className="dz-footer-logo" />
            <p className="dz-footer-tagline">
              Smart &amp; practical utility products for everyday life
            </p>
            <div className="dz-footer-child-badges">
              <a href="/dream-moto-store" className="dz-child-badge" title="Visit Dream Moto Store">
                <img src="/assets/dream-moto-logo.png" alt="Dream Moto" />
              </a>
              <a href="/dream-decore" className="dz-child-badge" title="Visit Decore Dreams Store">
                <img src="/assets/dream-decore-logo.png" alt="Decore Dreams" />
              </a>
            </div>
          </div>

          <div className="dz-footer-col">
            <h4>Quick Links</h4>
            <a href="#top" onClick={homeLink}>Home</a>
            <a href="#brands" onClick={homeLink}>Our brands</a>
            <a href="#manufacturing" onClick={homeLink}>Manufacturing</a>
            <a href="#about" onClick={homeLink}>About Us</a>
            <a href="#contact" onClick={enquiry('Contact Us')}>Contact Us</a>
          </div>

          <div className="dz-footer-col">
            <h4>For Business</h4>
            <a href="#business" onClick={enquiry('Business Enquiry')}>Business enquiry</a>
            <a href="#business" onClick={enquiry('Distributors Application')}>Distributors</a>
            <a href="#business" onClick={enquiry('Bulk Orders Quote')}>Bulk orders</a>
            <a href="#business" onClick={enquiry('Partner With D-Zone')}>Partner with us</a>
            <a href="/affiliate">Become a creator partner</a>
          </div>

          <div className="dz-footer-col">
            <h4>Support</h4>
            <a href="/dream-moto-store/#/faq">FAQs</a>
            <a href="/dream-moto-store/#/shipping">Shipping &amp; Delivery</a>
            <a href="/dream-moto-store/#/returns">Returns &amp; Refunds</a>
            <a href="#track" onClick={(e) => { e.preventDefault(); openModal({ type: 'track' }); }}>Track your order</a>
            <a href="#warranty" onClick={(e) => { e.preventDefault(); openModal({ type: 'info', key: 'warranty' }); }}>Warranty</a>
            <a href="#care" onClick={(e) => { e.preventDefault(); openModal({ type: 'info', key: 'care' }); }}>Product care</a>
          </div>

          <div className="dz-footer-col dz-footer-subscribe">
            <h4>Stay Connected</h4>
            <p>Get product updates, new launches and exclusive offers.</p>
            <form
              className="dz-newsletter-form"
              onSubmit={(e) => {
                e.preventDefault();
                setNewsEmail('');
                onSubscribed();
              }}
            >
              <input
                type="email"
                required
                value={newsEmail}
                onChange={(e) => setNewsEmail(e.target.value)}
                placeholder="Enter your email address"
              />
              <button type="submit" aria-label="Subscribe">→</button>
            </form>
            <div className="dz-social-row">
              <a href="https://www.instagram.com/dream_.moto/" target="_blank" rel="noreferrer" aria-label="Instagram" className="dz-social-btn">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" /></svg>
              </a>
              <a href="https://youtube.com/@dreammoto" target="_blank" rel="noreferrer" aria-label="YouTube" className="dz-social-btn">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" /></svg>
              </a>
              <a href="https://facebook.com/" target="_blank" rel="noreferrer" aria-label="Facebook" className="dz-social-btn">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
              </a>
              <a href="https://linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="dz-social-btn">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></svg>
              </a>
            </div>
          </div>
        </div>

        <div className="dz-footer-bottom">
          <span>© 2026 D-ZONE. All rights reserved.</span>
          <div className="dz-footer-legal">
            <a href="/dream-moto-store/#/privacy">Privacy Policy</a>
            <a href="/dream-moto-store/#/terms">Terms &amp; Conditions</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
