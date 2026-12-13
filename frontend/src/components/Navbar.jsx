import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { ShoppingCart, User, LogOut, Briefcase, Shield } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { cartItems } = useContext(CartContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-logo">
          Home<span>ase</span>
        </Link>

        <ul className="nav-menu">
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <Link to="/services">Services</Link>
          </li>
          <li>
            <Link to="/contact">Contact Us</Link>
          </li>
          {user && user.role === 'customer' && (
            <li>
              <Link to="/my-orders">My Orders</Link>
            </li>
          )}
           {user && user.role === 'worker' && (
            <li>
              <Link to="/worker-dashboard" className="worker-link">
                <Briefcase size={16} /> Worker Dashboard
              </Link>
            </li>
          )}
          {user && user.role === 'admin' && (
            <li>
              <Link to="/admin-dashboard" className="worker-link" style={{ color: 'var(--accent-color)' }}>
                <Shield size={16} /> Admin Panel
              </Link>
            </li>
          )}
        </ul>

        <div className="nav-actions">
          {user && user.role === 'customer' && (
            <Link to="/checkout" className="cart-badge-container" title="Cart">
              <ShoppingCart className="nav-icon" />
              {cartItems.length > 0 && (
                <span className="cart-count">{cartItems.length}</span>
              )}
            </Link>
          )}

          {user ? (
            <div className="user-profile-menu">
              <Link to="/profile" className="user-name" style={{ textDecoration: 'none', transition: 'color 0.2s' }} onMouseOver={(e) => e.target.style.color = 'var(--primary-color)'} onMouseOut={(e) => e.target.style.color = 'var(--text-dark)'}>
                Hi, {user.name}
              </Link>
              <button onClick={handleLogout} className="btn-logout" title="Logout">
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-login-nav">
              <User size={18} /> Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
