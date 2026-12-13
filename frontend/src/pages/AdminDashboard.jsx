import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Plus, Edit2, Trash2, X, AlertCircle, Sparkles } from 'lucide-react';
import { getFallbackImage } from '../utils/svgPlaceholders';

export default function AdminDashboard() {
  const { token, API_URL, user } = useContext(AuthContext);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Modal / Form States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null); // null means adding
  const [formData, setFormData] = useState({
    name: '',
    category: 'plumbing',
    price: '',
    description: '',
    image: ''
  });
  const [customCategory, setCustomCategory] = useState('');

  const categories = [
    { value: 'plumbing', label: 'Plumbing' },
    { value: 'electrical', label: 'Electrical' },
    { value: 'carpentry', label: 'Carpentry' },
    { value: 'appliance', label: 'Appliance Repair' },
    { value: 'pestcontrol', label: 'Pest Control' },
    { value: 'cleaning', label: 'Deep Cleaning' },
    { value: 'painting', label: 'Painting' },
    { value: 'custom', label: '+ Add Custom Category' }
  ];

  const fetchServices = async () => {
    try {
      const response = await fetch(`${API_URL}/services`);
      if (response.ok) {
        const data = await response.json();
        setServices(data);
      }
    } catch (err) {
      console.error('Error fetching services:', err);
      setError('Could not load services.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, [API_URL]);

  const handleOpenAdd = () => {
    setEditingService(null);
    setFormData({
      name: '',
      category: 'plumbing',
      price: '',
      description: '',
      image: ''
    });
    setCustomCategory('');
    setError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (service) => {
    setEditingService(service);
    const standardCategories = ['plumbing', 'electrical', 'carpentry', 'appliance', 'pestcontrol', 'cleaning', 'painting'];
    const isStandard = standardCategories.includes(service.category);
    
    setFormData({
      name: service.name,
      category: isStandard ? service.category : 'custom',
      price: service.price,
      description: service.description,
      image: service.image || ''
    });
    setCustomCategory(isStandard ? '' : service.category);
    setError('');
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    let finalCategory = formData.category;
    if (formData.category === 'custom') {
      if (!customCategory.trim()) {
        setError('Please enter a custom category name.');
        return;
      }
      finalCategory = customCategory.trim().toLowerCase().replace(/\s+/g, '');
    }

    const payload = {
      ...formData,
      category: finalCategory
    };

    const url = editingService 
      ? `${API_URL}/services/${editingService._id}`
      : `${API_URL}/services`;
    
    const method = editingService ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok) {
        setSuccessMsg(editingService ? 'Service updated successfully!' : 'Service added successfully!');
        setIsModalOpen(false);
        fetchServices();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setError(data.message || 'Operation failed');
      }
    } catch (err) {
      console.error('Error submitting service:', err);
      setError('Server error.');
    }
  };

  const handleDelete = async (serviceId) => {
    if (!window.confirm('Are you sure you want to delete this service?')) return;
    setError('');
    setSuccessMsg('');

    try {
      const response = await fetch(`${API_URL}/services/${serviceId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        setSuccessMsg('Service deleted successfully!');
        fetchServices();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        const data = await response.json();
        setError(data.message || 'Failed to delete service');
      }
    } catch (err) {
      console.error('Error deleting service:', err);
      setError('Server error.');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="error-container" style={{ textAlign: 'center', padding: '40px' }}>
        <AlertCircle size={48} style={{ color: '#ef4444' }} />
        <h3>Access Denied</h3>
        <p>You must be signed in as an administrator to access this panel.</p>
      </div>
    );
  }

  return (
    <div className="admin-dashboard-page animate-fade-in" style={{ padding: '24px' }}>
      
      {/* Toast Notification */}
      {successMsg && (
        <div className="toast-notification" style={{ position: 'fixed', bottom: '24px', right: '24px', background: '#10b981', color: '#ffffff', padding: '12px 24px', borderRadius: '8px', zIndex: 2000, display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
          <Sparkles size={16} /> {successMsg}
        </div>
      )}

      {/* Header section */}
      <div className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px', background: '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: 'var(--card-shadow)' }}>
        <div>
          <h2 style={{ fontSize: '28px', color: 'var(--text-dark)' }}>Admin Portal</h2>
          <p style={{ color: 'var(--text-light)', margin: 0 }}>Add, edit, or remove services from the HomeEase catalogue.</p>
        </div>
        <button 
          onClick={handleOpenAdd}
          style={{ background: 'var(--primary-color)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', transition: 'background 0.2s' }}
          onMouseOver={(e) => e.target.style.background = 'var(--primary-hover)'}
          onMouseOut={(e) => e.target.style.background = 'var(--primary-color)'}
        >
          <Plus size={18} /> Add New Service
        </button>
      </div>

      {/* Services Table */}
      {loading ? (
        <div className="loading-container">
          <div className="loader"></div>
          <p>Loading catalogue...</p>
        </div>
      ) : services.length === 0 ? (
        <div style={{ textAlign: 'center', background: '#ffffff', padding: '40px', borderRadius: '12px', boxShadow: 'var(--card-shadow)' }}>
          <p style={{ color: 'var(--text-light)' }}>No services available. Seed defaults or create a new one.</p>
        </div>
      ) : (
        <div style={{ background: '#ffffff', borderRadius: '12px', boxShadow: 'var(--card-shadow)', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: '16px 24px', color: '#475569', fontWeight: '600' }}>Service</th>
                  <th style={{ padding: '16px 24px', color: '#475569', fontWeight: '600' }}>Category</th>
                  <th style={{ padding: '16px 24px', color: '#475569', fontWeight: '600' }}>Price</th>
                  <th style={{ padding: '16px 24px', color: '#475569', fontWeight: '600' }}>Description</th>
                  <th style={{ padding: '16px 24px', color: '#475569', fontWeight: '600', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service._id} style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.2s' }}>
                    
                    {/* Service Info */}
                    <td style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <img 
                        src={service.image} 
                        alt={service.name} 
                        onError={(e) => { 
                           e.target.onerror = null; 
                           e.target.src = getFallbackImage(service.category, service.name);
                         }} 
                        style={{ width: '48px', height: '48px', borderRadius: '8px', objectFit: 'cover' }}
                      />
                      <strong style={{ color: 'var(--text-dark)' }}>{service.name}</strong>
                    </td>

                    {/* Category */}
                    <td style={{ padding: '16px 24px' }}>
                      <span style={{ textTransform: 'capitalize', background: '#f1f5f9', color: '#475569', padding: '4px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: '500' }}>
                        {service.category}
                      </span>
                    </td>

                    {/* Price */}
                    <td style={{ padding: '16px 24px', color: 'var(--text-dark)', fontWeight: '600' }}>
                      Rs. {service.price}
                    </td>

                    {/* Description */}
                    <td style={{ padding: '16px 24px', color: 'var(--text-light)', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {service.description}
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '16px 24px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                        <button 
                          onClick={() => handleOpenEdit(service)}
                          title="Edit"
                          style={{ background: '#f1f5f9', color: 'var(--primary-color)', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s' }}
                          onMouseOver={(e) => { e.target.style.background = 'var(--primary-color)'; e.target.style.color = '#ffffff'; }}
                          onMouseOut={(e) => { e.target.style.background = '#f1f5f9'; e.target.style.color = 'var(--primary-color)'; }}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(service._id)}
                          title="Delete"
                          style={{ background: '#fef2f2', color: '#ef4444', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s' }}
                          onMouseOver={(e) => { e.target.style.background = '#ef4444'; e.target.style.color = '#ffffff'; }}
                          onMouseOut={(e) => { e.target.style.background = '#fef2f2'; e.target.style.color = '#ef4444'; }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Service Modal */}
      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1050 }}>
          <div className="modal-box animate-fade-in" style={{ background: '#ffffff', width: '90%', maxWidth: '500px', borderRadius: '16px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)', overflow: 'hidden' }}>
            
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #e2e8f0', background: 'linear-gradient(135deg, var(--primary-color) 0%, #1e40af 100%)', color: '#ffffff' }}>
              <h3 style={{ margin: 0, color: '#ffffff', fontSize: '20px' }}>{editingService ? 'Edit Service' : 'Add New Service'}</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#ffffff', opacity: 0.8, cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} style={{ padding: '24px' }}>
              
              {error && (
                <div style={{ padding: '10px', background: '#fef2f2', color: '#ef4444', borderRadius: '6px', fontSize: '13px', marginBottom: '16px' }}>
                  {error}
                </div>
              )}

              {/* Service Name */}
              <div className="input-group" style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}>Service Name</label>
                <input 
                  type="text" 
                  name="name" 
                  value={formData.name} 
                  onChange={handleChange} 
                  required
                  placeholder="e.g. Toilet Flush Repair"
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none' }}
                />
              </div>

              {/* Category & Price */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}>Category</label>
                  <select 
                    name="category" 
                    value={formData.category} 
                    onChange={handleChange}
                    style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', background: '#ffffff' }}
                  >
                    {categories.map((cat) => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}>Price (Rs.)</label>
                  <input 
                    type="number" 
                    name="price" 
                    value={formData.price} 
                    onChange={handleChange} 
                    required
                    placeholder="e.g. 350"
                    style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none' }}
                  />
                </div>
              </div>

              {formData.category === 'custom' && (
                <div className="input-group" style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}>Custom Category Name</label>
                  <input 
                    type="text" 
                    value={customCategory} 
                    onChange={(e) => setCustomCategory(e.target.value)} 
                    required
                    placeholder="e.g. cleaning, deepcleaning"
                    style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none' }}
                  />
                </div>
              )}

              {/* Image URL */}
              <div className="input-group" style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}>Image URL</label>
                <input 
                  type="text" 
                  name="image" 
                  value={formData.image} 
                  onChange={handleChange} 
                  placeholder="Paste URL, or leave empty for category placeholder"
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none' }}
                />
              </div>

              {/* Description */}
              <div className="input-group" style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600' }}>Description</label>
                <textarea 
                  name="description" 
                  value={formData.description} 
                  onChange={handleChange} 
                  required
                  rows="3"
                  placeholder="Describe what the service includes..."
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', resize: 'none', fontFamily: 'inherit' }}
                />
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  style={{ background: 'var(--primary-color)', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
                >
                  {editingService ? 'Update Service' : 'Create Service'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
