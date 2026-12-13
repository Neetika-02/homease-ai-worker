import React, { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { User, Phone, Lock, Mail, Shield, Award, CheckCircle } from 'lucide-react';

export default function Profile() {
  const { user, token, API_URL } = useContext(AuthContext);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.name || '',
        phone: user.phone || ''
      }));
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (formData.password && formData.password !== formData.confirmPassword) {
      setErrorMsg('Passwords do not match');
      return;
    }

    setIsSubmitting(true);

    try {
      const body = {
        name: formData.name,
        phone: formData.phone
      };
      if (formData.password) {
        body.password = formData.password;
      }

      const response = await fetch(`${API_URL}/auth/user`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (response.ok) {
        setSuccessMsg('Profile updated successfully!');
        // Clear password fields
        setFormData(prev => ({ ...prev, password: '', confirmPassword: '' }));
        // Note: Reload to refresh user info in App
        setTimeout(() => window.location.reload(), 1500);
      } else {
        setErrorMsg(data.message || 'Failed to update profile');
      }
    } catch (err) {
      console.error('Error updating profile:', err);
      setErrorMsg('Server error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="loading-container">
        <div className="loader"></div>
        <p>Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="profile-page animate-fade-in" style={{ maxWidth: '600px', margin: '40px auto', padding: '24px' }}>
      <div className="profile-card" style={{ background: '#ffffff', borderRadius: '16px', boxShadow: 'var(--card-shadow)', border: '1px solid var(--glass-border)', overflow: 'hidden' }}>
        
        {/* Header Banner */}
        <div className="profile-banner" style={{ background: 'linear-gradient(135deg, var(--primary-color) 0%, #1e40af 100%)', padding: '32px 24px', color: '#ffffff', textAlign: 'center', position: 'relative' }}>
          <div className="avatar-circle" style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px auto', fontSize: '32px', fontWeight: 'bold' }}>
            {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <h2 style={{ color: '#ffffff', margin: 0, fontSize: '24px' }}>{user.name}</h2>
          <p style={{ opacity: 0.8, margin: '4px 0 0 0', textTransform: 'capitalize', fontSize: '14px', fontWeight: '500' }}>Role: {user.role}</p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: '32px 24px' }}>
          
          {errorMsg && (
            <div className="auth-alert-error" style={{ marginBottom: '20px', padding: '12px', background: '#fef2f2', color: '#ef4444', borderRadius: '8px', border: '1px solid #fecaca', fontSize: '14px' }}>
              {errorMsg}
            </div>
          )}
          
          {successMsg && (
            <div className="auth-alert-success" style={{ marginBottom: '20px', padding: '12px', background: '#ecfdf5', color: '#10b981', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle size={18} /> {successMsg}
            </div>
          )}

          {/* Email (Read Only) */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: 'var(--text-dark)' }}>Email Address (Cannot change)</label>
            <div className="auth-input-wrapper" style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px' }}>
              <Mail size={18} style={{ color: '#94a3b8', marginRight: '10px' }} />
              <input 
                type="email" 
                value={user.email} 
                disabled 
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: '#64748b', cursor: 'not-allowed' }}
              />
            </div>
          </div>

          {/* User Specialty (If Worker - Read Only) */}
          {user.role === 'worker' && user.specialty && (
            <div className="input-group" style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: 'var(--text-dark)' }}>Worker Specialty</label>
              <div className="auth-input-wrapper" style={{ display: 'flex', alignItems: 'center', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px' }}>
                <Award size={18} style={{ color: '#94a3b8', marginRight: '10px' }} />
                <input 
                  type="text" 
                  value={user.specialty} 
                  disabled 
                  style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: '#64748b', cursor: 'not-allowed', textTransform: 'capitalize' }}
                />
              </div>
            </div>
          )}

          {/* Name Field */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label htmlFor="name" style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: 'var(--text-dark)' }}>Full Name</label>
            <div className="auth-input-wrapper" style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px', background: '#ffffff' }}>
              <User size={18} style={{ color: '#94a3b8', marginRight: '10px' }} />
              <input 
                type="text" 
                id="name"
                name="name"
                value={formData.name} 
                onChange={handleChange}
                required
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-dark)' }}
              />
            </div>
          </div>

          {/* Phone Field */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label htmlFor="phone" style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: 'var(--text-dark)' }}>Phone Number</label>
            <div className="auth-input-wrapper" style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px', background: '#ffffff' }}>
              <Phone size={18} style={{ color: '#94a3b8', marginRight: '10px' }} />
              <input 
                type="text" 
                id="phone"
                name="phone"
                placeholder="e.g. +91 98765 43210"
                value={formData.phone} 
                onChange={handleChange}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-dark)' }}
              />
            </div>
          </div>

          <hr style={{ margin: '24px 0', border: 'none', borderTop: '1px solid #e2e8f0' }} />
          <h4 style={{ marginBottom: '12px', color: 'var(--text-dark)' }}>Change Password (Optional)</h4>

          {/* Password Field */}
          <div className="input-group" style={{ marginBottom: '20px' }}>
            <label htmlFor="password" style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: 'var(--text-dark)' }}>New Password</label>
            <div className="auth-input-wrapper" style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px', background: '#ffffff' }}>
              <Lock size={18} style={{ color: '#94a3b8', marginRight: '10px' }} />
              <input 
                type="password" 
                id="password"
                name="password"
                placeholder="Leave blank to keep current"
                value={formData.password} 
                onChange={handleChange}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-dark)' }}
              />
            </div>
          </div>

          {/* Confirm Password Field */}
          <div className="input-group" style={{ marginBottom: '24px' }}>
            <label htmlFor="confirmPassword" style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: 'var(--text-dark)' }}>Confirm New Password</label>
            <div className="auth-input-wrapper" style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px', background: '#ffffff' }}>
              <Lock size={18} style={{ color: '#94a3b8', marginRight: '10px' }} />
              <input 
                type="password" 
                id="confirmPassword"
                name="confirmPassword"
                placeholder="Confirm new password"
                value={formData.confirmPassword} 
                onChange={handleChange}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', color: 'var(--text-dark)' }}
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isSubmitting}
            style={{ width: '100%', background: 'var(--primary-color)', color: '#ffffff', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', transition: 'background 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            onMouseOver={(e) => { if(!isSubmitting) e.target.style.background = 'var(--primary-hover)'; }}
            onMouseOut={(e) => { if(!isSubmitting) e.target.style.background = 'var(--primary-color)'; }}
          >
            {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </form>

      </div>
    </div>
  );
}
