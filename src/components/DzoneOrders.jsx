'use client';

import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { cancelMyOrder, downloadInvoice, requestReturn, trackOrderByNumber } from '@/lib/ordersApi';
import { lastPaymentFailure, payCheckoutOnline } from '@/lib/paymentsApi';

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

/** Statuses a customer may still cancel; the backend enforces the same list. */
const CANCELLABLE = ['PENDING', 'CONFIRMED', 'PROCESSING'];

/** "Cash on delivery", "Paid online", "Awaiting payment"… */
export const paymentText = (o) =>
  o?.paymentStatus === 'PAID'
    ? o.paymentMethod === 'COD' ? 'Cash on delivery, paid' : 'Paid online'
    : o?.paymentStatus === 'PENDING'
      ? o.paymentMethod === 'COD' ? 'Cash on delivery' : 'Awaiting payment'
      : `Payment ${label(o?.paymentStatus).toLowerCase()}`;

export const STORE_NAMES = { 'd-zone': 'D-Zone', 'dream-moto': 'Dream Moto', 'dream-decore': 'Decore Dreams' };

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

const RETURN_REASONS = ['Damaged or faulty', 'Wrong item received', 'Does not fit', 'Not as described', 'No longer needed'];

const RETURN_TEXT = {
  REQUESTED: 'Return requested. We are checking it.',
  APPROVED: 'Return approved. We will contact you about the pick-up.',
  REJECTED: 'Return not accepted.',
  COMPLETED: 'Return completed.',
};

const label = (s) => String(s || '').replace(/_/g, ' ');

/** An ONLINE order still waiting for its payment (it is confirmed once paid). */
export const isAwaitingPayment = (o) =>
  !!o && o.paymentMethod === 'ONLINE' && o.paymentStatus === 'PENDING' && o.orderStatus !== 'CANCELLED';

/** Cancelled because the payment never arrived in time. */
export const isPaymentExpired = (o) =>
  !!o && o.orderStatus === 'CANCELLED' && /payment not received/i.test(o.cancelReason || '');

/** Status shown to shoppers: an unpaid online order reads "Awaiting payment". */
export const statusLabel = (o) =>
  o?.orderStatus === 'PENDING' && o?.paymentMethod === 'ONLINE' ? 'AWAITING_PAYMENT' : o?.orderStatus;

/** When an unpaid order must be paid by, e.g. "4:35 pm" or "4:35 pm, 21 Dec". */
export const payByText = (o) => {
  const t = o?.awaitingPayment?.payBy ? new Date(o.awaitingPayment.payBy) : null;
  if (!t || Number.isNaN(t.getTime())) return '';
  const time = t.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return t.toDateString() === new Date().toDateString()
    ? time
    : `${time}, ${t.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
};

/** "Payment pending" note with the deadline and the last failure, for an unpaid order. */
export function AwaitingPaymentNote({ order, failure }) {
  const by = payByText(order);
  const err = failure || order?.awaitingPayment?.lastError;
  return (
    <div className="dzo-box">
      {err && (
        <div className="dzo-error" style={{ margin: '0 0 6px' }}>
          Last payment failed: {err}
        </div>
      )}
      <div>
        Payment pending.{' '}
        {by ? (
          <>
            Your items are held until <b>{by}</b>;{' '}
          </>
        ) : (
          'Your items are held for a short time; '
        )}
        after that the order is cancelled. It is confirmed as soon as payment is received.
      </div>
    </div>
  );
}
const when = (d) => {
  if (!d) return '';
  const t = new Date(d);
  return Number.isNaN(t.getTime())
    ? String(d)
    : t.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

function StatusPill({ status, text }) {
  const c = STATUS_COLORS[status] || '#9ca3af';
  return (
    <span className="dzo-pill" style={{ color: c, borderColor: c }}>
      {label(text || status)}
    </span>
  );
}

/** Tracking details for one order: status, courier, timeline and items. */
function TrackingView({ info, publicView = false }) {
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
        <StatusPill status={info.orderStatus} text={statusLabel(info)} />
      </div>

      {publicView && isAwaitingPayment(info) && (
        <div className="dzo-box">
          Payment pending
          {payByText(info) ? (
            <>
              {' '}until <b>{payByText(info)}</b>
            </>
          ) : (
            ''
          )}
          . Sign in and open My Orders to pay for it.
        </div>
      )}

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
        <p className="dzo-cancelled">
          {isPaymentExpired(info)
            ? 'Payment was not received in time, so this order was cancelled.'
            : `This order was cancelled${info.cancelledAt ? ` on ${when(info.cancelledAt)}` : ''}.`}
        </p>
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

  // Opened from an order: show that order without asking for its number again.
  useEffect(() => {
    if (initialNumber) lookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      {info && <TrackingView info={info} publicView />}
    </div>
  );
}

/** Signed-in customer's orders, each with Track and (while allowed) Cancel. */
export function DzoneMyOrders({ orders, loading, onChanged, notify, onBuyAgain }) {
  const [payingId, setPayingId] = useState(null);
  const [failures, setFailures] = useState({});

  // Opens the payment window again for an order awaiting payment.
  const retryPayment = async (ord) => {
    setPayingId(ord.id);
    try {
      const outcome = await payCheckoutOnline(ord.checkoutId, STORE_NAMES[ord.store] || 'D-Zone');
      if (outcome === 'paid') {
        notify?.(`Payment received. Order ${ord.orderNumber} is confirmed!`);
        setFailures((f) => ({ ...f, [ord.id]: '' }));
      } else if (outcome === 'dismissed') {
        const why = lastPaymentFailure();
        setFailures((f) => ({ ...f, [ord.id]: why }));
        notify?.(`Payment not completed${why ? `: ${why}` : ''}. You can retry until ${payByText(ord) || 'the deadline'}.`);
      } else {
        notify?.('Online payment is not available right now. Please try again later.');
      }
    } catch (err) {
      notify?.(err instanceof Error ? err.message : 'Payment could not be completed.');
    } finally {
      setPayingId(null);
      onChanged?.();
    }
  };

  const [openId, setOpenId] = useState(null);
  const [tracking, setTracking] = useState({});
  const [cancelId, setCancelId] = useState(null);
  const [returnId, setReturnId] = useState(null);
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]);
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
    setReturnId(null);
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

  const confirmReturn = async (ord) => {
    setBusy(true);
    setError('');
    try {
      await requestReturn(ord.id, returnReason, reason.trim());
      notify?.('Return requested. We will get back to you soon.');
      setReturnId(null);
      setReason('');
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request the return.');
    } finally {
      setBusy(false);
    }
  };

  const [invoiceId, setInvoiceId] = useState(null);
  const saveInvoice = async (ord) => {
    setInvoiceId(ord.id);
    try {
      await downloadInvoice(ord);
    } catch (err) {
      notify?.(err instanceof Error ? err.message : 'The invoice could not be downloaded.');
    } finally {
      setInvoiceId(null);
    }
  };

  return (
    <div className="dzo">
      <small className="dzo-eyebrow">D-ZONE ORDERS</small>
      <h2 className="dzo-title">My Orders</h2>
      {loading ? (
        <p className="dzo-muted">Loading orders…</p>
      ) : orders.length === 0 ? (
        <div className="dzo-empty">
          <span><Package size={32} aria-hidden="true" /></span>
          <b>No orders yet</b>
          <p className="dzo-muted">Your orders will show here once you place one.</p>
        </div>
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
                      {paymentText(ord)}
                    </div>
                  </div>
                  <StatusPill status={ord.orderStatus} text={statusLabel(ord)} />
                </div>

                {isAwaitingPayment(ord) && <AwaitingPaymentNote order={ord} failure={failures[ord.id]} />}
                {ord.returnRequest && (
                  <p className="dzo-muted">
                    {RETURN_TEXT[ord.returnRequest.status]} {ord.returnRequest.adminNote}
                  </p>
                )}
                {isPaymentExpired(ord) && (
                  <p className="dzo-muted">Payment was not received in time, so this order was cancelled.</p>
                )}

                <div className="dzo-actions">
                  {isAwaitingPayment(ord) && ord.checkoutId && (
                    <button
                      type="button"
                      className="dz-btn-primary"
                      style={{ border: 0 }}
                      disabled={payingId === ord.id}
                      onClick={() => retryPayment(ord)}
                    >
                      {payingId === ord.id ? 'Opening payment…' : 'Retry payment'}
                    </button>
                  )}
                  {isPaymentExpired(ord) && onBuyAgain && (
                    <button type="button" className="dzo-btn" onClick={() => onBuyAgain(ord)}>
                      Buy again
                    </button>
                  )}
                  <button type="button" className="dzo-btn" onClick={() => toggleTrack(ord)}>
                    {openId === ord.id ? 'Hide tracking' : 'Track'}
                  </button>
                  {['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(ord.orderStatus) && (
                    <button type="button" className="dzo-btn" disabled={invoiceId === ord.id} onClick={() => saveInvoice(ord)}>
                      {invoiceId === ord.id ? 'Downloading…' : 'Invoice'}
                    </button>
                  )}
                  {ord.returnBy && (
                    <button
                      type="button"
                      className="dzo-btn"
                      onClick={() => {
                        setReturnId(returnId === ord.id ? null : ord.id);
                        setOpenId(null);
                        setCancelId(null);
                        setReason('');
                        setError('');
                      }}
                    >
                      Return
                    </button>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      className="dzo-btn dzo-btn-danger"
                      onClick={() => {
                        setCancelId(cancelId === ord.id ? null : ord.id);
                        setOpenId(null);
                        setReturnId(null);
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

                {returnId === ord.id && (
                  <div className="dzo-cancel">
                    <p>
                      Return <b>{ord.orderNumber}</b>? You can ask until {when(ord.returnBy)}. We will check your request and email you the
                      next steps.
                    </p>
                    <div className="dz-form-field">
                      <label htmlFor="dzoReturnReason">REASON</label>
                      <select id="dzoReturnReason" value={returnReason} onChange={(e) => setReturnReason(e.target.value)}>
                        {RETURN_REASONS.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={400}
                      aria-label="Details"
                      placeholder="Which item, and what is wrong with it? (optional)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                    {error && <p className="dzo-error">{error}</p>}
                    <div className="dzo-actions">
                      <button type="button" className="dzo-btn" onClick={() => setReturnId(null)} disabled={busy}>
                        Keep order
                      </button>
                      <button type="button" className="dzo-btn dzo-btn-danger" onClick={() => confirmReturn(ord)} disabled={busy}>
                        {busy ? 'Sending…' : 'Request return'}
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
