import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Calendar, User, Clipboard, CheckCircle } from 'lucide-react';

export default function MyOrders() {
  const { token, API_URL } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await fetch(`${API_URL}/orders/customer`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          setOrders(data);
        }
      } catch (err) {
        console.error('Error fetching customer orders:', err);
      } finally {
        setLoading(false);
      }
    };
    if (token) fetchOrders();
  }, [token, API_URL]);

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;
    try {
      const response = await fetch(`${API_URL}/orders/${orderId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        setOrders(orders.filter(o => o._id !== orderId));
      } else {
        const errData = await response.json();
        alert(errData.message || 'Failed to cancel booking');
      }
    } catch (err) {
      console.error('Error cancelling order:', err);
      alert('Error cancelling order. Please try again.');
    }
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'Pending': return 'status-pending';
      case 'Accepted': return 'status-accepted';
      case 'In Progress': return 'status-inprogress';
      case 'Completed': return 'status-completed';
      default: return '';
    }
  };

  return (
    <div className="orders-page animate-fade-in">
      <h2>My Orders</h2>
      <p>Track the progress of your booked services and get details of assigned workers.</p>

      {loading ? (
        <div className="loading-container">
          <div className="loader"></div>
          <p>Loading your orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="no-orders-box">
          <Clipboard size={48} />
          <p>You have not booked any services yet.</p>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <div key={order._id} className="order-card-card">
              {/* Card Header */}
              <div className="order-card-header">
                <div>
                  <span className="order-id-lbl">Payment ID: {order.paymentId}</span>
                  <span className="order-time-lbl">Ordered: {new Date(order.createdAt).toLocaleDateString()}</span>
                </div>
                <span className={`status-badge-lbl ${getStatusClass(order.status)}`}>
                  {order.status}
                </span>
              </div>

              {/* Card Layout */}
              <div className="order-card-details">
                {/* Services list */}
                <div className="order-details-services">
                  <h4>Booked Services</h4>
                  <ul>
                    {order.services.map((s, idx) => (
                      <li key={idx}>
                        <span>{s.name}</span>
                        <span className="srv-item-price">Rs. {s.price}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="details-total-price">
                    <span>Total Amount (incl. Rs. 200 fee):</span>
                    <strong>Rs. {order.total}</strong>
                  </div>
                </div>

                {/* Logistics */}
                <div className="order-details-logistics">
                  <div className="logistics-item">
                    <Calendar size={16} />
                    <div>
                      <h5>Scheduled Date</h5>
                      <p>{order.deliveryDetails?.serviceDate}</p>
                    </div>
                  </div>

                  <div className="logistics-item">
                    <User size={16} />
                    <div>
                      <h5>Assigned Professional</h5>
                      {order.worker ? (
                        <p>
                          <strong>{order.worker.name}</strong> ({order.worker.specialty})
                        </p>
                      ) : (
                        <p className="no-worker-assigned">Assigning a professional shortly...</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Progress bar timeline */}
              <div className="order-progress-timeline">
                <div className={`timeline-step ${['Pending', 'Accepted', 'In Progress', 'Completed'].includes(order.status) ? 'active' : ''}`}>
                  <div className="timeline-dot">1</div>
                  <span>Pending</span>
                </div>
                <div className={`timeline-step ${['Accepted', 'In Progress', 'Completed'].includes(order.status) ? 'active' : ''}`}>
                  <div className="timeline-dot">2</div>
                  <span>Accepted</span>
                </div>
                <div className={`timeline-step ${['In Progress', 'Completed'].includes(order.status) ? 'active' : ''}`}>
                  <div className="timeline-dot">3</div>
                  <span>In Progress</span>
                </div>
                <div className={`timeline-step ${order.status === 'Completed' ? 'active' : ''}`}>
                  <div className="timeline-dot">4</div>
                  <span>Completed</span>
                </div>
              </div>
              {order.status === 'Pending' && (
                <div className="order-cancel-container" style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 24px', borderTop: '1px solid #f1f5f9', background: '#fafafb' }}>
                  <button 
                    onClick={() => handleCancelOrder(order._id)}
                    className="btn-cancel-booking"
                    style={{ background: '#ef4444', color: '#ffffff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', transition: 'background 0.2s' }}
                    onMouseOver={(e) => e.target.style.background = '#dc2626'}
                    onMouseOut={(e) => e.target.style.background = '#ef4444'}
                  >
                    Cancel Booking
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
