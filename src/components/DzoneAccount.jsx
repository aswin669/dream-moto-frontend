'use client';

import { useEffect, useState } from 'react';
import {
  createAddress,
  deleteAddress,
  getAccountMe,
  listAddresses,
  updateAccountMe,
  updateAddress,
} from '@/lib/accountApi';
import { CUSTOMER_USER_KEY } from '@/lib/customerAuth';
import { getWishlist } from '@/lib/wishlistApi';
import { DzoneMyOrders } from './DzoneOrders';

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

const STORE_NAMES = { 'd-zone': 'D-Zone', 'dream-moto': 'Dream Moto', 'dream-decore': 'Decore Dreams' };
const STORE_PAGES = { 'dream-moto': '/dream-moto-store', 'dream-decore': '/dream-decore' };

const TABS = [
  { key: 'orders', icon: '📦', label: 'My Orders' },
  { key: 'profile', icon: '👤', label: 'Personal Profile' },
  { key: 'addresses', icon: '📍', label: 'Saved Addresses' },
  { key: 'wishlist', icon: '♡', label: 'My Wishlist' },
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
        </div>
        <div className="dz-form-field">
          <label htmlFor="dzaPhone">MOBILE NUMBER</label>
          <input
            id="dzaPhone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+919876543210"
            maxLength={20}
          />
        </div>
        {error && <p className="dzo-error">{error}</p>}
        <button type="submit" className="dz-btn-primary" style={{ border: 0 }} disabled={saving}>
          <span>{saving ? 'Saving…' : 'Update Profile'}</span>
        </button>
      </form>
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
          <label>RECIPIENT NAME *</label>
          <input required value={form.name} onChange={set('name')} />
        </div>
        <div className="dz-form-field">
          <label>PHONE NUMBER *</label>
          <input required type="tel" value={form.phone} onChange={set('phone')} />
        </div>
      </div>
      <div className="dz-form-field">
        <label>FLAT / HOUSE NO, BUILDING *</label>
        <input required value={form.line1} onChange={set('line1')} />
      </div>
      <div className="dz-form-field">
        <label>STREET / LOCALITY / AREA</label>
        <input value={form.line2} onChange={set('line2')} />
      </div>
      <div className="dza-grid-3">
        <div className="dz-form-field">
          <label>CITY *</label>
          <input required value={form.city} onChange={set('city')} />
        </div>
        <div className="dz-form-field">
          <label>STATE *</label>
          <input required value={form.state} onChange={set('state')} />
        </div>
        <div className="dz-form-field">
          <label>PINCODE *</label>
          <input required inputMode="numeric" maxLength={6} value={form.postalCode} onChange={set('postalCode')} />
        </div>
      </div>
      <div className="dza-grid-2">
        <div className="dz-form-field">
          <label>ADDRESS TYPE</label>
          <select value={form.type} onChange={set('type')}>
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
    if (!window.confirm('Delete this address?')) return;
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
                <button type="button" className="dzo-btn dzo-btn-danger" disabled={busyId === a.id} onClick={() => remove(a)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WishlistTab({ wishlist, onToggleWishlist, onAddToCart }) {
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
            const store = p.store || 'd-zone';
            const otherStore = STORE_PAGES[store];
            const image = p.image || (Array.isArray(p.images) ? p.images[0] : '');
            return (
              <div key={p.id} className="dzo-card dza-wish">
                {image ? <img src={image} alt="" /> : <span className="dzo-noimg" />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b className="dza-wish-name">{p.name}</b>
                  <div className="dzo-muted">
                    {STORE_NAMES[store] || store} • {money(p.price)}
                    {Number(p.stock) === 0 ? ' • Out of stock' : ''}
                  </div>
                  <div className="dzo-actions">
                    {otherStore ? (
                      <a className="dzo-btn" href={`${otherStore}#/product/${encodeURIComponent(p.id)}`}>
                        View in {STORE_NAMES[store]} ↗
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="dzo-btn"
                        disabled={Number(p.stock) === 0}
                        onClick={() => onAddToCart(p)}
                      >
                        Add to cart
                      </button>
                    )}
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
}) {
  return (
    <div className="dza">
      <aside className="dza-nav">
        <div className="dza-user">
          <div className="dza-avatar">{initials(user?.name)}</div>
          <div style={{ minWidth: 0 }}>
            <b className="dza-user-name">{user?.name || 'My Account'}</b>
            <span className="dzo-muted dza-user-email">{user?.email}</span>
          </div>
        </div>
        <nav className="dza-tabs" aria-label="Account sections">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`dza-tab ${tab === t.key ? 'active' : ''}`}
              aria-current={tab === t.key ? 'page' : undefined}
              onClick={() => onTabChange(t.key)}
            >
              <span aria-hidden="true">{t.icon}</span> {t.label}
            </button>
          ))}
          <button type="button" className="dza-tab dza-logout" onClick={onSignOut}>
            <span aria-hidden="true">⎋</span> Log Out
          </button>
        </nav>
      </aside>

      <section className="dza-content">
        {tab === 'orders' && (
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
