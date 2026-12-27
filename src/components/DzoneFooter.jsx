'use client';

import { useState } from 'react';
import { submitContactForm } from '@/lib/analyticsAndContactApi';

const HOME = '/assets/home';

const SOCIAL = [
  ['Instagram', 'https://www.instagram.com/dream_.moto/', 'social-instagram'],
  ['YouTube', 'https://youtube.com/@dreammoto', 'social-youtube'],
];

/**
 * The D-Zone main-site footer (Figma home design), shared by the home page
 * and the D-Zone shop. Its styles live in dzone-home.css.
 * `openModal` takes the home page's modal descriptors ({ type, title?, key? }).
 * `shopLinks` ([{ label, onClick }]), when given, makes this the shop's footer:
 * the shop's own links and the creator programme replace the main-site links,
 * business enquiries and other stores' badges.
 */
export default function DzoneFooter({ openModal, onSubscribed, shopLinks, id }) {
  const [newsEmail, setNewsEmail] = useState('');
  const [newsState, setNewsState] = useState(''); // '' | 'sending' | an error message

  // Sign-ups arrive with the contact messages in the admin.
  const subscribe = async (e) => {
    e.preventDefault();
    setNewsState('sending');
    try {
      await submitContactForm({
        store: 'd-zone',
        name: 'Newsletter subscriber',
        email: newsEmail.trim(),
        subject: 'Newsletter signup',
        message: 'Please add this email address to the newsletter.',
      });
      setNewsEmail('');
      setNewsState('');
      onSubscribed();
    } catch (err) {
      setNewsState(err?.message || 'Could not subscribe right now. Please try again.');
    }
  };
  const enquiry = (title) => (e) => {
    e.preventDefault();
    openModal({ type: 'enquiry', title });
  };
  const modalLink = (descriptor) => (e) => {
    e.preventDefault();
    openModal(descriptor);
  };

  return (
    <footer className="dh-footer" id={id}>
      <div className="dh-wrap">
        <div className="dh-footer-grid">
          <div className="dh-footer-brand">
            <img src={`${HOME}/logo-footer.svg`} width="220" height="40" alt="D-ZONE" />
            <p>Smart &amp; practical utility products for everyday life</p>
            {!shopLinks && (
              <div className="dh-footer-badges">
                <a href="/dream-moto-store" className="dh-badge-moto" title="Visit Dream Moto Store">
                  <img src={`${HOME}/badge-1.svg`} width="130.977" height="19.5207" alt="Dream Moto" />
                </a>
                <a href="/dream-decore" title="Visit Decore Dreams Store">
                  <img src={`${HOME}/badge-2.svg`} width="104.306" height="48.374" alt="Decore Dreams" />
                </a>
              </div>
            )}
          </div>

          {shopLinks ? (
            <>
              <div className="dh-footer-col">
                <h4>Shop</h4>
                {shopLinks.map(({ label, onClick }) => (
                  <a
                    key={label}
                    href="/shop"
                    style={{ textTransform: 'capitalize' }}
                    onClick={(e) => {
                      e.preventDefault();
                      onClick();
                    }}
                  >
                    {label}
                  </a>
                ))}
              </div>
              <div className="dh-footer-col">
                <h4>For Creators</h4>
                <a href="/affiliate">Become a creator partner</a>
              </div>
            </>
          ) : (
            <>
              <div className="dh-footer-col">
                <h4>Quick Links</h4>
                <a href="#top">Home</a>
                <a href="#brands">Our brands</a>
                <a href="#manufacturing">Manufacturing</a>
                <a href="#about">About Us</a>
                <a href="#contact" onClick={enquiry('Contact Us')}>Contact Us</a>
              </div>

              <div className="dh-footer-col">
                <h4>For Business</h4>
                <a href="#business" onClick={enquiry('Business Enquiry')}>Business enquiry</a>
                <a href="#business" onClick={enquiry('Distributors Application')}>Distributors</a>
                <a href="#business" onClick={enquiry('Bulk Orders Quote')}>Bulk orders</a>
                <a href="#business" onClick={enquiry('Partner With D-Zone')}>Partner with us</a>
                <a href="/affiliate">Become a creator partner</a>
              </div>
            </>
          )}

          <div className="dh-footer-col">
            <h4>Support</h4>
            <a href="#faq" onClick={modalLink({ type: 'info', key: 'faq' })}>FAQs</a>
            <a href="#shipping" onClick={modalLink({ type: 'info', key: 'shipping' })}>Shipping &amp; Delivery</a>
            <a href="#returns" onClick={modalLink({ type: 'info', key: 'returns' })}>Returns &amp; Refunds</a>
            <a href="#warranty" onClick={modalLink({ type: 'info', key: 'warranty' })}>Warranty</a>
            <a href="#care" onClick={modalLink({ type: 'info', key: 'care' })}>Product care</a>
            <a href="#track" onClick={modalLink({ type: 'track' })}>Track your order</a>
            {shopLinks && <a href="#contact" onClick={enquiry('Contact Us')}>Contact Us</a>}
          </div>

          <div className="dh-footer-col dh-footer-news">
            <h4>Stay Connected</h4>
            <p>Get product updates, new launches and exclusive offers.</p>
            <form className="dh-news-form" onSubmit={subscribe}>
              <input
                type="email"
                required
                value={newsEmail}
                onChange={(e) => setNewsEmail(e.target.value)}
                placeholder="Enter your email address"
                aria-label="Email address"
              />
              <button type="submit" aria-label="Subscribe" disabled={newsState === 'sending'}>
                <img src={`${HOME}/icon-send.svg`} width="24" height="24" alt="" />
              </button>
            </form>
            {newsState && newsState !== 'sending' && <p role="alert">{newsState}</p>}
            <div className="dh-social">
              {SOCIAL.map(([label, href, icon]) => (
                <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}>
                  <img src={`${HOME}/${icon}.svg`} width="24" height="24" alt="" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <img src={`${HOME}/divider-footer.svg`} width="1280" height="1" alt="" className="dh-footer-rule" />

        <div className="dh-footer-bottom">
          <span>© 2026 D-ZONE. All rights reserved.</span>
          <div className="dh-footer-legal">
            <a href="#privacy" onClick={modalLink({ type: 'info', key: 'privacy' })}>Privacy Policy</a>
            <a href="#terms" onClick={modalLink({ type: 'info', key: 'terms' })}>Terms &amp; Conditions</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
