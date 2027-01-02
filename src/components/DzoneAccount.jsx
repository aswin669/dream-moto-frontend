'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, LogOut, MapPin, Package, Phone, ShoppingCart, Trash2, Truck, User } from 'lucide-react';
import {
  changePassword,
  createAddress,
  deleteAddress,
  getAccountMe,
  listAddresses,
  sendEmailVerification,
  updateAccountMe,
  updateAddress,
} from '@/lib/accountApi';
import { CUSTOMER_USER_KEY } from '@/lib/customerAuth';
import { needsOptions } from '@/lib/productOptions';
import { getWishlist } from '@/lib/wishlistApi';
import { DzoneMyOrders } from './DzoneOrders';
import PasswordInput from './PasswordInput';

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');


const TABS = [
  { key: 'orders', Icon: Package, label: 'My Orders', text: 'Track, return or buy again' },
  { key: 'wishlist', Icon: Heart, label: 'My Wishlist', text: 'Products you saved' },
  { key: 'addresses', Icon: MapPin, label: 'Saved Addresses', text: 'Where we deliver' },
  { key: 'profile', Icon: User, label: 'Personal Profile', text: 'Name, mobile number, password' },
];

const initials = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?';

const errText = (err, fallback) => (err instanceof Error && err.message ? err.message : fallback);

/** Stores the edited profile where the rest of the shop reads the signed-in user. */
function saveUser(user) {
  try {
    window.localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(user));
  } catch {
    /* storage full or blocked: the page still shows the new values */
  }
}

function PasswordForm({ notify }) {
  const blank = { current: '', next: '', repeat: '' };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const field = (key, id, label, autoComplete) => (
    <div className="dz-form-field">
      <label htmlFor={id}>{label}</label>
      <PasswordInput
        id={id}
        required
        minLength={key === 'current' ? undefined : 8}
        autoComplete={autoComplete}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      />
    </div>
  );

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.next !== form.repeat) {
      setError('The new passwords are not the same.');
      return;
    }
    setSaving(true);
    try {
      await changePassword(form.current, form.next);
      setForm(blank);
      notify('Password changed. Other devices have been signed out.');
    } catch (err) {
      setError(errText(err, 'Your password could not be changed.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="dza-form" style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--ov-line, #2b2b2b)' }}>
      <b style={{ display: 'block', marginBottom: 12 }}>Change password</b>
      {field('current', 'dzaPwCurrent', 'CURRENT PASSWORD *', 'current-password')}
      {field('next', 'dzaPwNew', 'NEW PASSWORD * (AT LEAST 8 CHARACTERS)', 'new-password')}
      {field('repeat', 'dzaPwRepeat', 'REPEAT NEW PASSWORD *', 'new-password')}
      {error && <p className="dzo-error" role="alert">{error}</p>}
      <button type="submit" className="dz-btn-primary" style={{ border: 0 }} disabled={saving}>
        <span>{saving ? 'Saving…' : 'Change Password'}</span>
      </button>
    </form>
  );
}

function ProfileTab({ user, onUserChange, notify }) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getAccountMe()
      .then((me) => {
        if (!active || !me) return;
        setName(me.name || '');
        setPhone(me.phone || '');
        setEmail(me.email || '');
        const merged = { ...user, ...me };
        saveUser(merged);
        onUserChange(merged);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // Load once when the tab opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateAccountMe({ name: name.trim(), phone: phone.trim() || null });
      const merged = { ...user, ...updated };
      saveUser(merged);
      onUserChange(merged);
      notify('Profile updated.');
    } catch (err) {
      setError(errText(err, 'Could not update your profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <small className="dzo-eyebrow">YOUR DETAILS</small>
      <h2 className="dzo-title">Personal Profile</h2>
      <p className="dzo-muted" style={{ margin: '0 0 16px' }}>
        Your name and phone number are used for deliveries and filled in at checkout.
      </p>
      <form onSubmit={submit} className="dza-form">
        <div className="dz-form-field">
          <label htmlFor="dzaName">FULL NAME *</label>
          <input id="dzaName" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        </div>
        <div className="dz-form-field">
          <label htmlFor="dzaEmail">EMAIL ADDRESS</label>
          <input id="dzaEmail" type="email" value={email} readOnly className="dza-readonly" />
          <span className="dzo-muted">Your email is your sign-in and can't be changed here.</span>
          {user?.emailVerified === false && (
            <span className="dzo-muted">
              Not verified yet.{' '}
              <button
                type="button"
                className="dzo-link"
                style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
                onClick={() =>
                  sendEmailVerification()
                    .then((r) => notify(r.message))
                    .catch((err) => notify(errText(err, 'The link could not be sent.')))
                }
              >
                Send me the link
              </button>
            </span>
          )}
        </div>
        <div className="dz-form-field">
          <label htmlFor="dzaPhone">MOBILE NUMBER</label>
          <input
            id="dzaPhone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit mobile number"
            maxLength={20}
          />
        </div>
        {error && <p className="dzo-error">{error}</p>}
        <button type="submit" className="dz-btn-primary" style={{ border: 0 }} disabled={saving}>
          <span>{saving ? 'Saving…' : 'Update Profile'}</span>
        </button>
      </form>
      <PasswordForm notify={notify} />
    </div>
  );
}

const EMPTY_ADDRESS = {
  name: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  type: 'Home',
  isDefault: false,
};

function AddressForm({ initial, onCancel, onSaved, notify }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^[1-9]\d{5}$/.test(form.postalCode.trim())) {
      setError('Please enter a valid 6-digit pincode.');
      return;
    }
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim() || undefined,
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: 'India',
      type: form.type,
      isDefault: !!form.isDefault,
    };
    setSaving(true);
    try {
      if (initial.id) await updateAddress(initial.id, payload);
      else await createAddress(payload);
      notify(initial.id ? 'Address updated.' : 'Address saved.');
      onSaved();
    } catch (err) {
      setError(errText(err, 'Could not save this address.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="dza-card">
      <b style={{ display: 'block', marginBottom: 12 }}>{initial.id ? 'Edit address' : 'Add a new address'}</b>
      <div className="dza-grid-2">
        <div className="dz-form-field">
          <label htmlFor="dzAddrRecipientName">RECIPIENT NAME *</label>
          <input id="dzAddrRecipientName" required value={form.name} onChange={set('name')} />
        </div>
        <div className="dz-form-field">
          <label htmlFor="dzAddrPhoneNumber">PHONE NUMBER *</label>
          <input id="dzAddrPhoneNumber" required type="tel" value={form.phone} onChange={set('phone')} />
        </div>
      </div>
      <div className="dz-form-field">
        <label htmlFor="dzAddrFlatHouseNo">FLAT / HOUSE NO, BUILDING *</label>
        <input id="dzAddrFlatHouseNo" required value={form.line1} onChange={set('line1')} />
      </div>
      <div className="dz-form-field">
        <label htmlFor="dzAddrStreetLocalityArea">STREET / LOCALITY / AREA</label>
        <input id="dzAddrStreetLocalityArea" value={form.line2} onChange={set('line2')} />
      </div>
      <div className="dza-grid-3">
        <div className="dz-form-field">
          <label htmlFor="dzAddrCity">CITY *</label>
          <input id="dzAddrCity" required value={form.city} onChange={set('city')} />
        </div>
        <div className="dz-form-field">
          <label htmlFor="dzAddrState">STATE *</label>
          <input id="dzAddrState" required value={form.state} onChange={set('state')} />
        </div>
        <div className="dz-form-field">
          <label htmlFor="dzAddrPincode">PINCODE *</label>
          <input id="dzAddrPincode" required inputMode="numeric" maxLength={6} value={form.postalCode} onChange={set('postalCode')} />
        </div>
      </div>
      <div className="dza-grid-2">
        <div className="dz-form-field">
          <label htmlFor="dzAddrAddressType">ADDRESS TYPE</label>
          <select id="dzAddrAddressType" value={form.type} onChange={set('type')}>
            <option value="Home">Home</option>
            <option value="Work">Work / Office</option>
          </select>
        </div>
        <label className="dza-check">
          <input type="checkbox" checked={!!form.isDefault} onChange={set('isDefault')} /> Make this my default address
        </label>
      </div>
      {error && <p className="dzo-error">{error}</p>}
      <div className="dzo-actions">
        <button type="submit" className="dz-btn-primary" style={{ border: 0 }} disabled={saving}>
          <span>{saving ? 'Saving…' : 'Save Address'}</span>
        </button>
        <button type="button" className="dzo-btn" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddressesTab({ user, notify }) {
  const [addresses, setAddresses] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // address being edited, or a blank one for "add"
  const [busyId, setBusyId] = useState(null);
  const [deleteId, setDeleteId] = useState(null); // asking whether to delete this one

  const load = () => {
    setError('');
    listAddresses()
      .then((list) => setAddresses(Array.isArray(list) ? list : []))
      .catch((err) => {
        setAddresses([]);
        setError(errText(err, 'Could not load your addresses.'));
      });
  };

  useEffect(load, []);

  const makeDefault = async (a) => {
    setBusyId(a.id);
    try {
      await updateAddress(a.id, { isDefault: true });
      notify('Default address updated.');
      load();
    } catch (err) {
      notify(errText(err, 'Could not update this address.'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (a) => {
    setDeleteId(null);
    setBusyId(a.id);
    try {
      await deleteAddress(a.id);
      notify('Address deleted.');
      load();
    } catch (err) {
      notify(errText(err, 'Could not delete this address.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="dza-head">
        <div>
          <small className="dzo-eyebrow">DELIVERY</small>
          <h2 className="dzo-title">Saved Addresses</h2>
          <p className="dzo-muted" style={{ margin: 0 }}>Your default address is filled in at checkout.</p>
        </div>
        {!editing && (
          <button
            type="button"
            className="dz-btn-primary"
            style={{ border: 0 }}
            onClick={() =>
              setEditing({ ...EMPTY_ADDRESS, name: user?.name || '', phone: user?.phone || '', isDefault: !addresses?.length })
            }
          >
            <span>+ Add Address</span>
          </button>
        )}
      </div>

      {editing && (
        <AddressForm
          key={editing.id || 'new'}
          initial={{ ...EMPTY_ADDRESS, ...editing, line2: editing.line2 || '', type: editing.type || 'Home' }}
          notify={notify}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      {error && <p className="dzo-error">{error}</p>}
      {addresses === null ? (
        <p className="dzo-muted">Loading addresses…</p>
      ) : addresses.length === 0 && !editing ? (
        <p className="dzo-muted">No saved addresses yet.</p>
      ) : (
        <div className="dza-address-grid">
          {addresses.map((a) => (
            <div key={a.id} className={`dza-card ${a.isDefault ? 'dza-default' : ''}`}>
              <span className="dza-tag">
                {(a.type || 'Home').toUpperCase()}
                {a.isDefault ? ' • DEFAULT' : ''}
              </span>
              <b style={{ display: 'block', margin: '6px 0 4px' }}>{a.name}</b>
              <div className="dzo-muted" style={{ lineHeight: 1.6 }}>
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ''}
                <br />
                {a.city}, {a.state} - {a.postalCode}
                <br />
                Phone: {a.phone}
              </div>
              <div className="dzo-actions">
                <button type="button" className="dzo-btn" disabled={busyId === a.id} onClick={() => setEditing(a)}>
                  Edit
                </button>
                {!a.isDefault && (
                  <button type="button" className="dzo-btn" disabled={busyId === a.id} onClick={() => makeDefault(a)}>
                    Set default
                  </button>
                )}
                <button type="button" className="dzo-btn dzo-btn-danger" disabled={busyId === a.id} onClick={() => setDeleteId(a.id)}>
                  Delete
                </button>
              </div>
              {deleteId === a.id && (
                <div className="dzo-cancel">
                  <p>Delete this address?</p>
                  <div className="dzo-actions">
                    <button type="button" className="dzo-btn" onClick={() => setDeleteId(null)}>Keep</button>
                    <button type="button" className="dzo-btn dzo-btn-danger" onClick={() => remove(a)}>Yes, delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The saved products; `items` is null while they load. */
function useWishlistItems(wishlist) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  // Reload whenever an item is added or removed elsewhere in the shop.
  const key = wishlist.join(',');
  useEffect(() => {
    let active = true;
    getWishlist()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
        setItems(list.map((it) => it.product || it).filter((p) => p && p.id));
      })
      .catch((err) => {
        if (!active) return;
        setItems([]);
        setError(errText(err, 'Could not load your wishlist.'));
      });
    return () => {
      active = false;
    };
  }, [key]);
  return { items, error };
}

const wishImage = (p) => p.image || (Array.isArray(p.images) ? p.images[0] : '') || '/assets/store-all-dzone.webp';

/** The window behind the shop's Wishlist buttons: only the saved products, as cards. */
export function ShopWishlist({ wishlist, onToggleWishlist, onAddToCart, onOpen, onClose }) {
  const { items, error } = useWishlistItems(wishlist);
  const count = items?.length || 0;
  return (
    <div className="dzx-wish">
      <h2>My Wishlist {count > 0 && <span>{count} {count === 1 ? 'item' : 'items'}</span>}</h2>
      {items === null ? (
        <div className="dzx-wish-grid" aria-busy="true" aria-label="Loading wishlist">
          <div className="dzx-wish-sk" />
          <div className="dzx-wish-sk" />
        </div>
      ) : error ? (
        <p className="dzo-error" role="alert">{error}</p>
      ) : count === 0 ? (
        <div className="dzx-wish-empty">
          <span><Heart size={34} aria-hidden="true" /></span>
          <b>Nothing saved yet</b>
          <p>Tap the heart on any product to save it here.</p>
          <button type="button" className="dz-btn-primary" style={{ border: 0 }} onClick={onClose}>Start shopping</button>
        </div>
      ) : (
        <ul className="dzx-wish-grid">
          {items.map((p) => {
            const old = Number(p.oldPrice || 0);
            const off = old > p.price ? Math.round((1 - p.price / old) * 100) : 0;
            const soldOut = Number(p.stock) === 0;
            return (
              <li key={p.id} className="dzx-wish-card">
                <button type="button" className="dzx-wish-open" onClick={() => onOpen(p)}>
                  <img src={wishImage(p)} alt="" />
                  <b>{p.name}</b>
                </button>
                {off > 0 && <span className="dzx-wish-off">{off}% OFF</span>}
                <button type="button" className="dzx-wish-remove" aria-label={`Remove ${p.name} from wishlist`} onClick={() => onToggleWishlist(p.id)}>
                  <Trash2 size={18} aria-hidden="true" />
                </button>
                <p className="dzx-wish-price">
                  <b>{money(p.price)}</b>
                  {off > 0 && <s>{money(old)}</s>}
                </p>
                <button type="button" className="dzx-wish-add" disabled={soldOut} onClick={() => onAddToCart(p)}>
                  {!soldOut && <ShoppingCart size={17} aria-hidden="true" />}
                  {soldOut ? 'Out of stock' : needsOptions(p) ? 'Choose options' : 'Add to cart'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function WishlistTab({ wishlist, onToggleWishlist, onAddToCart }) {
  const { items, error } = useWishlistItems(wishlist);
  return (
    <div>
      <small className="dzo-eyebrow">SAVED FOR LATER</small>
      <h2 className="dzo-title">My Wishlist</h2>
      {error && <p className="dzo-error">{error}</p>}
      {items === null ? (
        <p className="dzo-muted">Loading wishlist…</p>
      ) : items.length === 0 ? (
        <p className="dzo-muted">Nothing saved yet. Tap the heart on any product to save it here.</p>
      ) : (
        <div className="dzo-list">
          {items.map((p) => {
            const image = p.image || (Array.isArray(p.images) ? p.images[0] : '');
            return (
              <div key={p.id} className="dzo-card dza-wish">
                {image ? <img src={image} alt="" /> : <span className="dzo-noimg" />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b className="dza-wish-name">{p.name}</b>
                  <div className="dzo-muted">
                    {money(p.price)}
                    {Number(p.stock) === 0 ? ' • Out of stock' : ''}
                  </div>
                  <div className="dzo-actions">
                    <button
                      type="button"
                      className="dzo-btn"
                      disabled={Number(p.stock) === 0}
                      onClick={() => onAddToCart(p)}
                    >
                      Add to cart
                    </button>
                    <button type="button" className="dzo-btn dzo-btn-danger" onClick={() => onToggleWishlist(p.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * The signed-in customer's D-Zone account: orders, profile, saved addresses
 * and wishlist, like the account pages of the other stores.
 * Tab 'menu' (the shop's Profile button): phones show the list of sections by
 * itself, and each section then opens alone with a Back button; wider screens
 * show the list beside the orders. `onHelp` (shop only) adds Track Order and
 * Contact Us; it takes the home page's modal descriptors.
 */
export default function DzoneAccount({
  tab,
  onTabChange,
  user,
  onUserChange,
  onSignOut,
  notify,
  orders,
  ordersLoading,
  onOrdersChanged,
  onBuyAgain,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onHelp,
}) {
  const ref = useRef(null);
  const section = tab === 'menu' ? 'orders' : tab;
  const counts = { orders: orders.length, wishlist: wishlist.length };

  // Each section starts at its top.
  useEffect(() => {
    const scroller = ref.current?.closest('.dz-modal');
    if (scroller) scroller.scrollTop = 0;
  }, [tab]);

  const row = (key, Icon, label, text, onClick, className = '') => (
    <button
      key={key}
      type="button"
      className={`dza-tab ${className}`}
      aria-current={section === key ? 'page' : undefined}
      onClick={onClick}
    >
      <span className="dza-tab-icon"><Icon size={18} aria-hidden="true" /></span>
      <span className="dza-tab-label">{label}{text && <small>{text}</small>}</span>
      {counts[key] > 0 && <span className="dza-tab-count">{counts[key]}</span>}
      {text && <ChevronRight className="dza-tab-go" size={18} aria-hidden="true" />}
    </button>
  );

  return (
    <div className={`dza ${tab === 'menu' ? 'dza-menu' : ''}`} ref={ref}>
      <h2 className="dza-page-title">Profile</h2>
      <button type="button" className="dza-back" onClick={() => onTabChange('menu')}>
        <ChevronLeft size={20} aria-hidden="true" /> Profile
      </button>
      <aside className="dza-nav">
        <div className="dza-user">
          <div className="dza-avatar">{initials(user?.name)}</div>
          <div style={{ minWidth: 0 }}>
            <b className="dza-user-name">{user?.name || 'My Account'}</b>
            <span className="dzo-muted dza-user-email">{user?.email}</span>
          </div>
        </div>
        <nav className="dza-tabs" aria-label="Account sections">
          {TABS.map((t) =>
            row(t.key, t.Icon, t.label, t.text, () => onTabChange(t.key), section === t.key ? 'active' : '')
          )}
          {onHelp && row('track', Truck, 'Track Order', 'Find a parcel by order number', () => onHelp({ type: 'track' }), 'dza-gap')}
          {onHelp && row('contact', Phone, 'Contact Us', 'We are here to help', () => onHelp({ type: 'enquiry', title: 'Contact Us' }))}
          {row('logout', LogOut, 'Log Out', '', onSignOut, 'dza-logout')}
        </nav>
      </aside>

      <section className="dza-content">
        {section === 'orders' && (
          <DzoneMyOrders
            orders={orders}
            loading={ordersLoading}
            onChanged={onOrdersChanged}
            notify={notify}
            onBuyAgain={onBuyAgain}
          />
        )}
        {tab === 'profile' && <ProfileTab user={user} onUserChange={onUserChange} notify={notify} />}
        {tab === 'addresses' && <AddressesTab user={user} notify={notify} />}
        {tab === 'wishlist' && (
          <WishlistTab wishlist={wishlist} onToggleWishlist={onToggleWishlist} onAddToCart={onAddToCart} />
        )}
      </section>
    </div>
  );
}
