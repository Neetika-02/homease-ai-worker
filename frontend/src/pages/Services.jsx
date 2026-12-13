import React, { useState, useEffect, useContext } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { Sparkles, Check } from 'lucide-react';
import { getFallbackImage } from '../utils/svgPlaceholders';

export default function Services() {
  const { API_URL, user } = useContext(AuthContext);
  const { addToCart, cartItems } = useContext(CartContext);
  const [services, setServices] = useState([]);
  const [filteredServices, setFilteredServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState('');
  
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('cat') || 'all';
  const [activeCategory, setActiveCategory] = useState(initialCategory);

  const defaultCategories = [
    { name: 'All Services', key: 'all' },
    { name: 'Plumbing', key: 'plumbing' },
    { name: 'Electrical', key: 'electrical' },
    { name: 'Carpentry', key: 'carpentry' },
    { name: 'Appliance Repair', key: 'appliance' },
    { name: 'Pest Control', key: 'pestcontrol' },
    { name: 'Deep Cleaning', key: 'cleaning' },
    { name: 'Painting', key: 'painting' }
  ];

  const [sidebarCategories, setSidebarCategories] = useState(defaultCategories);

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const response = await fetch(`${API_URL}/services`);
        if (response.ok) {
          const data = await response.json();
          setServices(data);
        }
      } catch (err) {
        console.error('Error fetching services:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchServices();
  }, [API_URL]);

  useEffect(() => {
    const uniqueCats = [...new Set(services.map(s => s.category))];
    const mapped = defaultCategories.map(dc => {
      return { ...dc, exists: dc.key === 'all' || uniqueCats.includes(dc.key) };
    });

    const activeCats = mapped.filter(m => m.exists);

    uniqueCats.forEach(cat => {
      if (!activeCats.some(ac => ac.key === cat)) {
        let name = cat.charAt(0).toUpperCase() + cat.slice(1);
        activeCats.push({ name, key: cat });
      }
    });

    setSidebarCategories(activeCats);
  }, [services]);

  useEffect(() => {
    if (activeCategory === 'all') {
      setFilteredServices(services);
    } else {
      setFilteredServices(services.filter((s) => s.category === activeCategory));
    }
  }, [services, activeCategory]);

  const handleAddToCart = (service) => {
    if (user && user.role !== 'customer') {
      setNotification('Workers cannot add services to the cart!');
      setTimeout(() => setNotification(''), 3000);
      return;
    }
    addToCart(service);
    setNotification(`"${service.name}" added to cart successfully!`);
    setTimeout(() => setNotification(''), 3000);
  };

  return (
    <div className="services-page animate-fade-in">
      {/* Toast Notification */}
      {notification && (
        <div className="toast-notification">
          <Sparkles size={16} /> {notification}
        </div>
      )}

      <div className="services-header-title">
        <h2>Our Premium Home Services</h2>
        <p>Select from our widely range of services. Safe, guaranteed work from vetted specialists.</p>
      </div>

      <div className="services-content-layout">
        {/* Sidebar Filters */}
        <aside className="services-sidebar">
          <h3>Categories</h3>
          <ul className="category-list">
            {sidebarCategories.map((cat) => (
              <li key={cat.key}>
                <button
                  onClick={() => setActiveCategory(cat.key)}
                  className={`category-btn-filter ${activeCategory === cat.key ? 'active' : ''}`}
                >
                  {cat.name}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* Services Grid */}
        <main className="services-main-content">
          {loading ? (
            <div className="loading-container">
              <div className="loader"></div>
              <p>Loading premium services...</p>
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="empty-services">
              <p>No services found in this category.</p>
            </div>
          ) : (
            <div className="services-items-grid">
              {filteredServices.map((service) => {
                const isInCart = cartItems.some((item) => item._id === service._id);
                return (
                  <div key={service._id} className="service-item-card">
                    <div className="service-card-image-box">
                      <img 
                        src={service.image || getFallbackImage(service.category, service.name)} 
                        alt={service.name} 
                        onError={(e) => { 
                           e.target.onerror = null; 
                           e.target.src = getFallbackImage(service.category, service.name);
                         }} 
                      />
                      <span className="category-badge">{service.category}</span>
                    </div>
                    <div className="service-card-body">
                      <h3>{service.name}</h3>
                      <p>{service.description}</p>
                      
                      <div className="service-card-footer">
                        <span className="service-price">Rs. {service.price}</span>
                        {isInCart ? (
                          <button className="btn-added-cart" disabled>
                            <Check size={16} /> In Cart
                          </button>
                        ) : (
                          <button
                            onClick={() => handleAddToCart(service)}
                            className="btn-add-cart"
                          >
                            Add To Cart
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
