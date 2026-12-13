import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            Home<span>ase</span>
          </Link>
          <p>Your premium gateway to trusted home maintenance, plumbing, electrical, and cleaning services.</p>
        </div>
        <div className="footer-links">
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/services">Services</Link></li>
            <li><Link to="/contact">Contact Us</Link></li>
            <li><Link to="/login">Worker Login</Link></li>
          </ul>
        </div>
        <div className="footer-services">
          <h4>Our Services</h4>
          <ul>
            <li>Plumbing & Piping</li>
            <li>Electrical & Rewiring</li>
            <li>Furniture & Carpentry</li>
            <li>AC & Appliance Repair</li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} Homease. All rights reserved.</p>
      </div>
    </footer>
  );
}
