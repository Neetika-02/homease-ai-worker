import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { getFallbackImage } from '../utils/svgPlaceholders';
import AiWorkerPanel from '../components/AiWorkerPanel';
import { Briefcase, ListTodo, CheckSquare, Calendar, User, Phone, MapPin, Clipboard, Bot } from 'lucide-react';

export default function WorkerDashboard() {
  const { token, API_URL, user, loading: authLoading } = useContext(AuthContext);
  
  const [activeTab, setActiveTab] = useState('ai-worker'); // ai-worker, my-services, pending, active, completed
  const [orders, setOrders] = useState([]);
  const [myServicesList, setMyServicesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // Fetch worker tasks/orders and services
  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Orders relevant for worker
      const ordersRes = await fetch(`${API_URL}/orders/worker`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (ordersRes.ok) {
        const ordersData = await ordersRes.json();
        setOrders(ordersData);
      }

      // 2. Fetch all services to filter "My Services"
      const servicesRes = await fetch(`${API_URL}/services`);
      if (servicesRes.ok) {
        const servicesData = await servicesRes.json();
        // Filter by worker specialty
        if (user && user.specialty) {
          const specialtyToCategory = {
            'plumber': 'plumbing',
            'electrician': 'electrical',
            'carpenter': 'carpentry',
            'appliance': 'appliance',
            'pestcontrol': 'pestcontrol',
            'cleaning': 'cleaning',
            'painting': 'painting'
          };
          const category = specialtyToCategory[user.specialty];
          setMyServicesList(servicesData.filter(s => s.category === category));
        }
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && user) {
      fetchData();
    } else if (!authLoading && (!token || !user)) {
      setLoading(false);
    }
  }, [token, user, authLoading]);

  const handleStatusUpdate = async (orderId, newStatus) => {
    setUpdatingId(orderId);
    try {
      const response = await fetch(`${API_URL}/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (response.ok) {
        // Refresh list
        await fetchData();
      }
    } catch (err) {
      console.error('Error updating order status:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  // Filter orders by tabs
  const pendingRequests = orders.filter(o => o.status === 'Pending');
  const activeJobs = orders.filter(o => o.status === 'Accepted' || o.status === 'In Progress');
  const completedJobs = orders.filter(o => o.status === 'Completed');

  return (
    <div className="worker-dashboard animate-fade-in">
      {/* Dashboard Welcome Header */}
      <div className="dashboard-banner">
        <h2>Worker Portal Dashboard</h2>
        <div className="worker-meta-details">
          <span><strong>Professional:</strong> {user?.name}</span>
          <span><strong>Specialty Role:</strong> <span className="spec-badge-lbl">{user?.specialty?.toUpperCase()}</span></span>
        </div>
      </div>

      {/* Dashboard Sub Navigation Tabs */}
      <div className="dashboard-tabs">
        <button
          onClick={() => setActiveTab('ai-worker')}
          className={`tab-btn ${activeTab === 'ai-worker' ? 'active' : ''}`}
        >
          <Bot size={16} /> AI Growth Worker
        </button>
        <button
          onClick={() => setActiveTab('my-services')}
          className={`tab-btn ${activeTab === 'my-services' ? 'active' : ''}`}
        >
          <Briefcase size={16} /> My Services
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          className={`tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
        >
          <ListTodo size={16} /> Pending Requests ({pendingRequests.length})
        </button>
        <button
          onClick={() => setActiveTab('active')}
          className={`tab-btn ${activeTab === 'active' ? 'active' : ''}`}
        >
          <Clipboard size={16} /> Active Jobs ({activeJobs.length})
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={`tab-btn ${activeTab === 'completed' ? 'active' : ''}`}
        >
          <CheckSquare size={16} /> Completed Jobs ({completedJobs.length})
        </button>
      </div>

      {loading ? (
        <div className="loading-container">
          <div className="loader"></div>
          <p>Loading details...</p>
        </div>
      ) : !user ? (
        <div className="ai-panel-card">
          <h4>Please Sign In as Worker</h4>
          <p className="ai-muted">Your session is not active (for example, if the server was restarting during refresh).</p>
          <Link to="/login" className="btn-ai-primary" style={{ marginTop: 12, textDecoration: 'none' }}>
            Go to Login
          </Link>
        </div>
      ) : (
        <div className="tab-pane-content">
          {/* Autonomous AI Worker Tab */}
          {activeTab === 'ai-worker' && (
            <AiWorkerPanel token={token} API_URL={API_URL} onOrdersUpdated={fetchData} />
          )}

          {/* My Services Tab */}
          {activeTab === 'my-services' && (
            <div className="my-services-pane">
              <h3>Services Offered under your specialty ({user?.specialty})</h3>
              <div className="services-small-grid">
                {myServicesList.map(service => (
                  <div key={service._id} className="service-mini-card">
                    <img 
                      src={service.image || getFallbackImage(service.category, service.name)} 
                      alt={service.name} 
                      onError={(e) => { 
                        e.target.onerror = null; 
                        e.target.src = getFallbackImage(service.category, service.name);
                      }} 
                    />
                    <div className="mini-card-body">
                      <h4>{service.name}</h4>
                      <p>{service.description}</p>
                      <span className="price-lbl">Price: Rs. {service.price}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pending Requests Tab */}
          {activeTab === 'pending' && (
            <div className="requests-pane">
              <h3>Pending Customer Bookings</h3>
              {pendingRequests.length === 0 ? (
                <p className="no-records-msg">No pending booking requests available right now.</p>
              ) : (
                <div className="worker-job-list">
                  {pendingRequests.map(order => (
                    <div key={order._id} className="worker-job-card">
                      <div className="job-card-header">
                        <h4>Job Request</h4>
                        <span className="status-badge-lbl status-pending">{order.status}</span>
                      </div>

                      <div className="job-card-grid">
                        <div className="job-services-list">
                          <h5>Requested Services</h5>
                          <ul>
                            {order.services.map((s, idx) => (
                              <li key={idx}>{s.name} - Rs. {s.price}</li>
                            ))}
                          </ul>
                          <div className="job-pricing">
                            <span>Subtotal: Rs. {order.subtotal}</span>
                            <span>Total (with charges): Rs. {order.total}</span>
                          </div>
                        </div>

                        {/* Customer & Logistics details */}
                        <div className="job-customer-details">
                          <h5>Customer Details</h5>
                          <p><User size={14} /> {order.deliveryDetails?.firstName} {order.deliveryDetails?.lastName}</p>
                          <p><Phone size={14} /> {order.deliveryDetails?.phone} {order.deliveryDetails?.altPhone && `(Alt: ${order.deliveryDetails?.altPhone})`}</p>
                          <p><MapPin size={14} /> {order.deliveryDetails?.address}, {order.deliveryDetails?.city}, {order.deliveryDetails?.state} - {order.deliveryDetails?.zipCode}</p>
                          <p><Calendar size={14} /> Scheduled Date: <strong>{order.deliveryDetails?.serviceDate}</strong></p>
                        </div>
                      </div>

                      <div className="job-action-buttons">
                        <button
                          onClick={() => handleStatusUpdate(order._id, 'Accepted')}
                          disabled={updatingId === order._id}
                          className="btn-job-accept"
                        >
                          Accept Job Request
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Jobs Tab */}
          {activeTab === 'active' && (
            <div className="requests-pane">
              <h3>Your Active Jobs</h3>
              {activeJobs.length === 0 ? (
                <p className="no-records-msg">You do not have any active jobs in progress.</p>
              ) : (
                <div className="worker-job-list">
                  {activeJobs.map(order => (
                    <div key={order._id} className="worker-job-card">
                      <div className="job-card-header">
                        <h4>Active Job Details</h4>
                        <span className={`status-badge-lbl ${order.status === 'Accepted' ? 'status-accepted' : 'status-inprogress'}`}>
                          {order.status}
                        </span>
                      </div>

                      <div className="job-card-grid">
                        <div className="job-services-list">
                          <h5>Services</h5>
                          <ul>
                            {order.services.map((s, idx) => (
                              <li key={idx}>{s.name} - Rs. {s.price}</li>
                            ))}
                          </ul>
                          <div className="job-pricing">
                            <strong>Total: Rs. {order.total}</strong>
                          </div>
                        </div>

                        <div className="job-customer-details">
                          <h5>Customer Details</h5>
                          <p><User size={14} /> {order.deliveryDetails?.firstName} {order.deliveryDetails?.lastName}</p>
                          <p><Phone size={14} /> {order.deliveryDetails?.phone}</p>
                          <p><MapPin size={14} /> {order.deliveryDetails?.address}, {order.deliveryDetails?.city}</p>
                          <p><Calendar size={14} /> Scheduled Date: <strong>{order.deliveryDetails?.serviceDate}</strong></p>
                        </div>
                      </div>

                      {/* Dropdown status update as requested */}
                      <div className="job-status-update-control">
                        <label htmlFor={`statusSelect-${order._id}`}>Update Job Status:</label>
                        <select
                          id={`statusSelect-${order._id}`}
                          value={order.status}
                          onChange={(e) => handleStatusUpdate(order._id, e.target.value)}
                          disabled={updatingId === order._id}
                          className="status-dropdown-input"
                        >
                          <option value="Accepted">Accepted</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Completed Jobs Tab */}
          {activeTab === 'completed' && (
            <div className="requests-pane">
              <h3>Completed Jobs History</h3>
              {completedJobs.length === 0 ? (
                <p className="no-records-msg">You have not completed any jobs yet.</p>
              ) : (
                <div className="worker-job-list">
                  {completedJobs.map(order => (
                    <div key={order._id} className="worker-job-card completed-job-border">
                      <div className="job-card-header">
                        <h4>Completed Job</h4>
                        <span className="status-badge-lbl status-completed">{order.status}</span>
                      </div>

                      <div className="job-card-grid">
                        <div className="job-services-list">
                          <h5>Services Done</h5>
                          <ul>
                            {order.services.map((s, idx) => (
                              <li key={idx}>{s.name}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="job-customer-details">
                          <h5>Customer & Schedule</h5>
                          <p><User size={14} /> {order.deliveryDetails?.firstName} {order.deliveryDetails?.lastName}</p>
                          <p><Calendar size={14} /> Date: {order.deliveryDetails?.serviceDate}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
