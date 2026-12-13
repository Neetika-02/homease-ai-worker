import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Wrench, Zap, Scissors, ShieldAlert, Sparkles, Paintbrush, Hammer } from 'lucide-react';

export default function Home() {
  const navigate = useNavigate();

  const categories = [
    { name: 'Plumbing', icon: <Wrench size={32} />, categoryKey: 'plumbing', desc: 'Fix leakages, pipes, and tap installations.' },
    { name: 'Electrical', icon: <Zap size={32} />, categoryKey: 'electrical', desc: 'Fan installation, house wiring & boards.' },
    { name: 'Carpentry', icon: <Hammer size={32} />, categoryKey: 'carpentry', desc: 'Furniture repairs, modular shelves & wardobe.' },
    { name: 'Appliance Repair', icon: <Scissors size={32} />, categoryKey: 'appliance', desc: 'AC, refrigerator, & washing machine fixes.' },
    { name: 'Pest Control', icon: <ShieldAlert size={32} />, categoryKey: 'pestcontrol', desc: 'Termite protection and general insect sprays.' },
    { name: 'Deep Cleaning', icon: <Sparkles size={32} />, categoryKey: 'cleaning', desc: 'Complete bathroom, sofa and floor cleaning.' },
    { name: 'Painting', icon: <Paintbrush size={32} />, categoryKey: 'painting', desc: 'Premium wall paints and touchups.' }
  ];

  return (
    <div className="home-page animate-fade-in">
      {/* Hero Banner Section */}
      <section className="hero-section">
        <div className="hero-banner">
          <div className="hero-image-wrapper">
            <img 
              src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1200&q=80" 
              alt="Plumber worker repairing pipes under kitchen sink" 
              className="hero-img"
            />
            <div className="hero-overlay">
              <div className="hero-content">
                <h1>Book your services<br />here....</h1>
                <p className="welcome-tag">Welcome to Homeease!</p>
                <p className="hero-desc">
                  We make it easy for you to find trusted home services with just a few clicks. 
                  Whether you need cleaning, painting, shifting, plumbing, or repairs, we've got you covered. 
                  Simply choose the service you need, book a professional, and relax while we take care of the rest. 
                  With Homeease, home maintenance has never been easier!
                </p>
                <button 
                  onClick={() => navigate('/services')} 
                  className="btn-primary hero-btn"
                >
                  View Services
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Categories Section */}
      <section className="categories-section">
        <h2 className="section-title">Why choose Homease?</h2>
        <p className="section-subtitle">We provide high-quality home service professionals at your doorstep.</p>
        
        <div className="categories-grid">
          {categories.map((cat, idx) => (
            <div 
              key={idx} 
              className="category-card"
              onClick={() => navigate(`/services?cat=${cat.categoryKey}`)}
            >
              <div className="category-icon">{cat.icon}</div>
              <h3>{cat.name}</h3>
              <p>{cat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quality Standards Section */}
      <section className="features-section">
        <div className="feature-container">
          <div className="feature-item">
            <h3>Verified Professionals</h3>
            <p>Every worker on our platform undergoes background checks and quality audits.</p>
          </div>
          <div className="feature-item">
            <h3>Calculated Transparent Pricing</h3>
            <p>Know exactly what you pay beforehand. No hidden charges or extra fees.</p>
          </div>
          <div className="feature-item">
            <h3>24/7 Dedicated Support</h3>
            <p>Need assistance? Contact our support staff anytime for your booking needs.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
