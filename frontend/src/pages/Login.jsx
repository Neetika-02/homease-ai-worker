import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Lock, Mail, User, ShieldCheck, Hammer, Phone, Shield } from 'lucide-react';

export default function Login() {
  const { login, signup, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';

  const [isLoginView, setIsLoginView] = useState(true);
  const [role, setRole] = useState('customer'); // customer, worker, or admin
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    specialty: 'plumber'
  });
  
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      if (user.role === 'worker') {
        navigate('/worker-dashboard');
      } else if (user.role === 'admin') {
        navigate('/admin-dashboard');
      } else {
        navigate(redirect);
      }
    }
  }, [user, navigate, redirect]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (isLoginView) {
      const res = await login(formData.email, formData.password);
      if (res.success) {
        setSuccessMsg('Logged in successfully!');
        if (res.user.role === 'worker') {
          navigate('/worker-dashboard');
        } else if (res.user.role === 'admin') {
          navigate('/admin-dashboard');
        } else {
          navigate(redirect);
        }
      } else {
        setErrorMsg(res.message);
      }
    } else {
      const res = await signup(
        formData.name,
        formData.email,
        formData.password,
        role,
        formData.specialty,
        formData.phone
      );
      if (res.success) {
        setSuccessMsg('Account created successfully!');
        if (res.user.role === 'worker') {
          navigate('/worker-dashboard');
        } else if (res.user.role === 'admin') {
          navigate('/admin-dashboard');
        } else {
          navigate(redirect);
        }
      } else {
        setErrorMsg(res.message);
      }
    }
  };

  const specialties = [
    { value: 'plumber', label: 'Plumber' },
    { value: 'electrician', label: 'Electrician' },
    { value: 'carpenter', label: 'Carpenter' },
    { value: 'appliance', label: 'Appliance Repair Specialist' },
    { value: 'pestcontrol', label: 'Pest Control Professional' },
    { value: 'cleaning', label: 'Cleaning Expert' },
    { value: 'painting', label: 'Painter' }
  ];

  return (
    <div className="login-page animate-fade-in">
      <div className="auth-box-card">
        {/* Toggle between Login and Register */}
        <div className="auth-tabs">
          <button
            onClick={() => { setIsLoginView(true); setErrorMsg(''); }}
            className={`auth-tab-btn ${isLoginView ? 'active' : ''}`}
          >
            Sign In
          </button>
          <button
            onClick={() => { setIsLoginView(false); setErrorMsg(''); }}
            className={`auth-tab-btn ${!isLoginView ? 'active' : ''}`}
          >
            Register
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <h3>{isLoginView ? 'Welcome Back' : 'Create Account'}</h3>
          <p className="auth-subtitle">
            {isLoginView ? 'Sign in to book and track services' : 'Sign up to start booking premium home services'}
          </p>

          {errorMsg && <div className="auth-alert-error">{errorMsg}</div>}
          {successMsg && <div className="auth-alert-success">{successMsg}</div>}

          {/* User Name (only for Sign Up) */}
          {!isLoginView && (
            <div className="input-group">
              <label htmlFor="regName">Full Name</label>
              <div className="auth-input-wrapper">
                <User className="input-icon" size={18} />
                <input
                  id="regName"
                  type="text"
                  name="name"
                  placeholder="e.g. John Doe"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          )}

          {/* Phone (only for Sign Up) */}
          {!isLoginView && (
            <div className="input-group">
              <label htmlFor="regPhone">Phone Number</label>
              <div className="auth-input-wrapper">
                <Phone className="input-icon" size={18} />
                <input
                  id="regPhone"
                  type="text"
                  name="phone"
                  placeholder="e.g. +91 98765 43210"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="input-group">
            <label htmlFor="authEmail">Email Address</label>
            <div className="auth-input-wrapper">
              <Mail className="input-icon" size={18} />
              <input
                id="authEmail"
                type="email"
                name="email"
                placeholder="e.g. john@example.com"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Password */}
          <div className="input-group">
            <label htmlFor="authPass">Password</label>
            <div className="auth-input-wrapper">
              <Lock className="input-icon" size={18} />
              <input
                id="authPass"
                type="password"
                name="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Role selector (only for Sign Up) */}
          {!isLoginView && (
            <div className="input-group">
              <label>Register As</label>
              <div className="role-selector-flex">
                <label className={`role-radio-lbl ${role === 'customer' ? 'checked' : ''}`}>
                  <input
                    type="radio"
                    name="role"
                    value="customer"
                    checked={role === 'customer'}
                    onChange={() => setRole('customer')}
                  />
                  <ShieldCheck size={18} /> Customer
                </label>
                <label className={`role-radio-lbl ${role === 'worker' ? 'checked' : ''}`}>
                  <input
                    type="radio"
                    name="role"
                    value="worker"
                    checked={role === 'worker'}
                    onChange={() => setRole('worker')}
                  />
                  <Hammer size={18} /> Service Worker
                </label>
                <label className={`role-radio-lbl ${role === 'admin' ? 'checked' : ''}`}>
                  <input
                    type="radio"
                    name="role"
                    value="admin"
                    checked={role === 'admin'}
                    onChange={() => setRole('admin')}
                  />
                  <Shield size={18} /> Admin
                </label>
              </div>
            </div>
          )}

          {/* Specialty Dropdown (only for Worker Sign Up) */}
          {!isLoginView && role === 'worker' && (
            <div className="input-group">
              <label htmlFor="workerSpec">Select Specialty</label>
              <select
                id="workerSpec"
                name="specialty"
                value={formData.specialty}
                onChange={handleChange}
                className="specialty-dropdown"
              >
                {specialties.map((spec) => (
                  <option key={spec.value} value={spec.value}>
                    {spec.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button type="submit" className="btn-auth-submit">
            {isLoginView ? 'Sign In' : 'Sign Up'}
          </button>

          {isLoginView && (
            <button
              type="button"
              className="btn-ai-demo-login"
              onClick={async () => {
                setErrorMsg('');
                const res = await login('ramesh@homeease.demo', 'Password123!');
                if (res.success) {
                  navigate('/worker-dashboard');
                } else {
                  setErrorMsg(res.message);
                }
              }}
            >
              Demo Entrepreneur Sign-In (Ramesh Sharma — Electrician)
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
