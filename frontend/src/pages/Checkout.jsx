import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import RazorpayModal from '../components/RazorpayModal';
import { Trash2, Calendar, ShoppingBag, CreditCard } from 'lucide-react';

export default function Checkout() {
  const { user, token, API_URL } = useContext(AuthContext);
  const { cartItems, removeFromCart, getSubtotal, serviceCharges, getTotal, clearCart } = useContext(CartContext);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: user?.email || '',
    city: '',
    address: '',
    state: '',
    zipCode: '',
    phone: '',
    altPhone: '',
    serviceDate: ''
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [successToast, setSuccessToast] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('online');

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({ ...prev, email: user.email }));
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleProceed = (e) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    
    if (!user) {
      navigate('/login?redirect=checkout');
      return;
    }
    
    if (paymentMethod === 'cod') {
      const codId = 'cod_' + Math.random().toString(36).substring(2, 10).toUpperCase();
      handlePaymentSuccess(codId);
    } else {
      setIsModalOpen(true);
    }
  };

  const handlePaymentSuccess = async (paymentId) => {
    setIsModalOpen(false);
    try {
      const response = await fetch(`${API_URL}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          services: cartItems,
          deliveryDetails: formData,
          subtotal: getSubtotal(),
          serviceCharges: serviceCharges,
          total: getTotal(),
          paymentId: paymentId
        })
      });

      if (response.ok) {
        clearCart();
        setSuccessToast('Your service has been booked successfully!');
        
        // Hide toast and redirect to My Orders after 4 seconds
        setTimeout(() => {
          setSuccessToast('');
          navigate('/my-orders');
        }, 4000);
      } else {
        console.error('Failed to create order');
      }
    } catch (err) {
      console.error('Checkout error:', err);
    }
  };

  return (
    <div className="checkout-page animate-fade-in">
      {/* Toast Notification */}
      {successToast && (
        <div className="booking-success-toast">
          {successToast}
        </div>
      )}

      <h2>Checkout Details</h2>

      {cartItems.length === 0 ? (
        <div className="empty-cart-checkout">
          <ShoppingBag size={64} />
          <h3>Your cart is empty</h3>
          <p>Browse our services and add some before checking out.</p>
          <button onClick={() => navigate('/services')} className="btn-primary">
            Explore Services
          </button>
        </div>
      ) : (
        <div className="checkout-layout">
          {/* Left Panel: Delivery Information Form */}
          <form className="delivery-form" onSubmit={handleProceed}>
            <h3>Delivery Information</h3>
            <div className="form-row-two">
              <div className="input-group">
                <label>First Name</label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="e.g. Rom"
                  required
                />
              </div>
              <div className="input-group">
                <label>Last Name</label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="e.g. test"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="e.g. codeaj33@gmail.com"
                required
              />
            </div>

            <div className="form-row-two">
              <div className="input-group">
                <label>City</label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="e.g. Dubai"
                  required
                />
              </div>
              <div className="input-group">
                <label>Address</label>
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="e.g. Bangalore"
                  required
                />
              </div>
            </div>

            <div className="form-row-three">
              <div className="input-group">
                <label>State</label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleChange}
                  placeholder="e.g. Karnataka"
                  required
                />
              </div>
              <div className="input-group">
                <label>Zip Code</label>
                <input
                  type="text"
                  name="zipCode"
                  value={formData.zipCode}
                  onChange={handleChange}
                  placeholder="e.g. test"
                  required
                />
              </div>
              <div className="input-group">
                <label>Phone Number</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g. 23454323"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label>Alternative Phone Number</label>
              <input
                type="tel"
                name="altPhone"
                value={formData.altPhone}
                onChange={handleChange}
                placeholder="e.g. 4376574367"
              />
            </div>

            <div className="input-group date-picker-group">
              <label>Select Service Date</label>
              <div className="date-input-icon">
                <Calendar size={18} />
                <input
                  type="date"
                  name="serviceDate"
                  value={formData.serviceDate}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="input-group" style={{ marginTop: '24px' }}>
              <label>Select Payment Method</label>
              <div className="role-selector-flex" style={{ marginTop: '4px' }}>
                <label className={`role-radio-lbl ${paymentMethod === 'online' ? 'checked' : ''}`} style={{ padding: '12px', fontSize: '13.5px' }}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="online"
                    checked={paymentMethod === 'online'}
                    onChange={() => setPaymentMethod('online')}
                  />
                  Online (UPI / QR)
                </label>
                <label className={`role-radio-lbl ${paymentMethod === 'cod' ? 'checked' : ''}`} style={{ padding: '12px', fontSize: '13.5px' }}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                  />
                  Cash on Delivery (COD)
                </label>
              </div>
            </div>

            <button type="submit" className="btn-proceed-submit" style={{ marginTop: '24px' }}>
              <CreditCard size={18} /> {paymentMethod === 'cod' ? 'PLACE ORDER (CASH ON DELIVERY)' : 'PROCEED TO PAYMENT'}
            </button>
          </form>

          {/* Right Panel: Cart Summary & Items */}
          <div className="cart-total-panel">
            <h3>Cart Items</h3>
            <div className="checkout-cart-items">
              {cartItems.map((item) => (
                <div key={item._id} className="checkout-item-row">
                  <div>
                    <h4>{item.name}</h4>
                    <span className="checkout-item-cat">{item.category}</span>
                  </div>
                  <div className="checkout-item-actions">
                    <span className="checkout-item-price">Rs. {item.price}</span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item._id)}
                      className="btn-trash-item"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <hr />

            <div className="cart-pricing-details">
              <h3>Cart Total</h3>
              <div className="price-row">
                <span>Subtotal</span>
                <span>Rs. {getSubtotal()}</span>
              </div>
              <div className="price-row">
                <span>Service charges</span>
                <span>Rs. {serviceCharges}</span>
              </div>
              <hr />
              <div className="price-row total-row">
                <span>Total</span>
                <span>Rs. {getTotal()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Razorpay Simulation Modal */}
      <RazorpayModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        totalAmount={getTotal()}
        phoneNumber={formData.phone}
        onPaymentSuccess={handlePaymentSuccess}
      />
    </div>
  );
}
