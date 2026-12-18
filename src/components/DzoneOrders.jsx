'use client';

import { useState } from 'react';
import { cancelMyOrder, trackOrderByNumber } from '@/lib/ordersApi';

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

/** Statuses a customer may still cancel; the backend enforces the same list. */
const CANCELLABLE = ['PENDING', 'CONFIRMED', 'PROCESSING'];

const STORE_NAMES = { 'd-zone': 'D-Zone', 'dream-moto': 'Dream Moto', 'dream-decore': 'Decore Dreams' };

const STATUS_COLORS = {
  PENDING: '#f59e0b',
  CONFIRMED: '#3b82f6',
  PROCESSING: '#3b82f6',
  SHIPPED: '#8b5cf6',
  OUT_FOR_DELIVERY: '#8b5cf6',
  DELIVERED: '#22c55e',
  CANCELLED: '#ef4444',
  RETURNED: '#9ca3af',
};

const label = (s) => String(s || '').replace(/_/g, ' ');
const when = (d) => {
  if (!d) return '';
  const t = new Date(d);
  return Number.isNaN(t.getTime())
    ? String(d)
    : t.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

function StatusPill({ status }) {
  const c = STATUS_COLORS[status] || '#9ca3af';
  return (
    <span className="dzo-pill" style={{ color: c, borderColor: c }}>
      {label(status)}
    </span>
  );
}

/** Tracking details for one order: status, courier, timeline and items. */
function TrackingView({ info }) {
  const stages = Array.isArray(info.trackingStages) ? info.trackingStages : [];
  return (
    <div className="dzo-track">
      <div className="dzo-row">
        <div>
          <b>{info.orderNumber}</b>
          <div className="dzo-muted">
            {STORE_NAMES[info.store] || info.store} • Placed {when(info.createdAt)}
          </div>
        </div>
        <StatusPill status={info.orderStatus} />
      </div>

      {(info.courier || info.awb) && (
        <div className="dzo-box">
          {info.courier && <div>Courier: <b>{info.courier}</b></div>}
          {info.awb && <div>AWB: <b>{info.awb}</b></div>}
          {info.trackingUrl && (
            <a href={info.trackingUrl} target="_blank" rel="noopener noreferrer" className="dzo-link">
              Track on courier website ↗
            </a>
          )}
        </div>
      )}

      {info.orderStatus === 'CANCELLED' ? (
        <p className="dzo-cancelled">This order was cancelled{info.cancelledAt ? ` on ${when(info.cancelledAt)}` : ''}.</p>
      ) : stages.length > 0 ? (
        <ol className="dzo-steps">
          {stages.map((s, i) => (
            <li key={`${s.name}-${i}`} className={s.done ? 'done' : ''}>
              <span className="dzo-dot" />
              <div>
                <b>{s.name}</b>
                {s.time && <span className="dzo-muted"> • {when(s.time)}</span>}
                {s.desc && <div className="dzo-muted">{s.desc}</div>}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="dzo-muted">Tracking updates appear here once the order ships.</p>
      )}

      {Array.isArray(info.items) && info.items.length > 0 && (
        <div className="dzo-items">
          {info.items.map((it) => (
            <div key={it.id} className="dzo-item">
              {it.image ? <img src={it.image} alt="" /> : <span className="dzo-noimg" />}
              <div>
                <div>{it.name}</div>
                <div className="dzo-muted">
                  Qty {it.qty}
                  {it.size ? ` • ${it.size}` : ''}
                  {it.color ? ` • ${it.color}` : ''} • {money(it.price)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Public "Track order" form: anyone with an order number can look it up. */
export function DzoneTrackOrder({ initialNumber = '' }) {
  const [number, setNumber] = useState(initialNumber);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const lookup = async (e) => {
    e?.preventDefault();
    const n = number.trim().toUpperCase();
    if (!n) return;
    setLoading(true);
    setError('');
    setInfo(null);
    try {
      setInfo(await trackOrderByNumber(n));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dzo">
      <small className="dzo-eyebrow">D-ZONE ORDER TRACKING</small>
      <h2 className="dzo-title">Track your order</h2>
      <p className="dzo-muted">Enter the order number from your confirmation (for example DZ-1024).</p>
      <form className="dzo-form" onSubmit={lookup}>
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          placeholder="Order number"
          aria-label="Order number"
          autoFocus
        />
        <button type="submit" className="dz-btn-primary" disabled={loading || !number.trim()}>
          {loading ? 'Checking…' : 'Track'}
        </button>
      </form>
      {error && <p className="dzo-error">{error}</p>}
      {info && <TrackingView info={info} />}
    </div>
  );
}

/** Signed-in customer's orders, each with Track and (while allowed) Cancel. */
export function DzoneMyOrders({ orders, loading, onChanged, notify }) {
  const [openId, setOpenId] = useState(null);
  const [tracking, setTracking] = useState({});
  const [cancelId, setCancelId] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggleTrack = async (ord) => {
    if (openId === ord.id) {
      setOpenId(null);
      return;
    }
    setOpenId(ord.id);
    setCancelId(null);
    if (tracking[ord.id]) return;
    try {
      const info = await trackOrderByNumber(ord.orderNumber);
      setTracking((t) => ({ ...t, [ord.id]: info }));
    } catch (err) {
      setTracking((t) => ({ ...t, [ord.id]: { error: err instanceof Error ? err.message : 'Could not load tracking.' } }));
    }
  };

  const confirmCancel = async (ord) => {
    setBusy(true);
    setError('');
    try {
      await cancelMyOrder(ord.id, reason.trim() || 'Cancelled by customer');
      notify?.(`Order ${ord.orderNumber} cancelled.`);
      setCancelId(null);
      setReason('');
      setTracking((t) => {
        const next = { ...t };
        delete next[ord.id];
        return next;
      });
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel this order.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dzo">
      <small className="dzo-eyebrow">D-ZONE UNIFIED ORDERS</small>
      <h2 className="dzo-title">My Orders (All Stores)</h2>
      {loading ? (
        <p className="dzo-muted">Loading orders…</p>
      ) : orders.length === 0 ? (
        <p className="dzo-muted">No orders placed yet.</p>
      ) : (
        <div className="dzo-list">
          {orders.map((ord) => {
            const canCancel = CANCELLABLE.includes(ord.orderStatus);
            const t = tracking[ord.id];
            return (
              <div key={ord.id} className="dzo-card">
                <div className="dzo-row">
                  <div>
                    <b>{ord.orderNumber}</b>
                    <div className="dzo-muted">
                      {STORE_NAMES[ord.store] || ord.store} • {when(ord.createdAt)} • {money(ord.total)}
                    </div>
                    <div className="dzo-muted">
                      Payment: {ord.paymentMethod ? `${ord.paymentMethod} ` : ''}{label(ord.paymentStatus).toLowerCase()}
                    </div>
                  </div>
                  <StatusPill status={ord.orderStatus} />
                </div>

                <div className="dzo-actions">
                  <button type="button" className="dzo-btn" onClick={() => toggleTrack(ord)}>
                    {openId === ord.id ? 'Hide tracking' : 'Track'}
                  </button>
                  {canCancel && (
                    <button
                      type="button"
                      className="dzo-btn dzo-btn-danger"
                      onClick={() => {
                        setCancelId(cancelId === ord.id ? null : ord.id);
                        setOpenId(null);
                        setReason('');
                        setError('');
                      }}
                    >
                      Cancel order
                    </button>
                  )}
                </div>

                {cancelId === ord.id && (
                  <div className="dzo-cancel">
                    <p>
                      Cancel <b>{ord.orderNumber}</b>?
                      {ord.paymentStatus === 'PAID' && ' You have already paid, so our team will refund you to your original payment method after the cancellation.'}
                    </p>
                    <textarea
                      rows={2}
                      maxLength={500}
                      placeholder="Reason (optional)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    {error && <p className="dzo-error">{error}</p>}
                    <div className="dzo-actions">
                      <button type="button" className="dzo-btn" onClick={() => setCancelId(null)} disabled={busy}>
                        Keep order
                      </button>
                      <button
                        type="button"
                        className="dzo-btn dzo-btn-danger"
                        onClick={() => confirmCancel(ord)}
                        disabled={busy}
                      >
                        {busy ? 'Cancelling…' : 'Yes, cancel'}
                      </button>
                    </div>
                  </div>
                )}

                {openId === ord.id &&
                  (!t ? (
                    <p className="dzo-muted">Loading tracking…</p>
                  ) : t.error ? (
                    <p className="dzo-error">{t.error}</p>
                  ) : (
                    <TrackingView info={t} />
                  ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
