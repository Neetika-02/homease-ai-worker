import React, { useState } from 'react';
import { Mail, Phone, MapPin, Send } from 'lucide-react';

export default function Contact() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setFormData({ name: '', email: '', message: '' });
    setTimeout(() => setSubmitted(false), 4000);
  };

  return (
    <div className="contact-page animate-fade-in">
      <div className="contact-header">
        <h2>Contact Us</h2>
        <p>Get in touch with us for support, business queries, or feedback.</p>
      </div>

      <div className="contact-layout">
        {/* Contact info cards */}
        <div className="contact-info-cards">
          <div className="contact-card">
            <Mail className="contact-icon" />
            <div>
              <h4>Email Us</h4>
              <p>support@homeease.com</p>
            </div>
          </div>

          <div className="contact-card">
            <Phone className="contact-icon" />
            <div>
              <h4>Call Us</h4>
              <p>+91 98765 43210</p>
            </div>
          </div>

          <div className="contact-card">
            <MapPin className="contact-icon" />
            <div>
              <h4>Our Headquarters</h4>
              <p>102, Innovation Park, Bangalore, Karnataka, India</p>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <form className="contact-form" onSubmit={handleSubmit}>
          <h3>Send us a Message</h3>
          
          {submitted && (
            <div className="contact-success-alert">
              Thank you for contacting us! We will get back to you shortly.
            </div>
          )}

          <div className="input-group">
            <label htmlFor="contactName">Name</label>
            <input
              id="contactName"
              type="text"
              placeholder="Your Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="input-group">
            <label htmlFor="contactEmail">Email</label>
            <input
              id="contactEmail"
              type="email"
              placeholder="Your Email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <div className="input-group">
            <label htmlFor="contactMsg">Message</label>
            <textarea
              id="contactMsg"
              rows="5"
              placeholder="How can we help you?"
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              required
            ></textarea>
          </div>

          <button type="submit" className="btn-contact-submit">
            <Send size={16} /> Send Message
          </button>
        </form>
      </div>
    </div>
  );
}
