import React, { useState, useEffect } from 'react';
import { CheckCircle, X, Shield, QrCode } from 'lucide-react';

export default function RazorpayModal({ isOpen, onClose, totalAmount, phoneNumber, onPaymentSuccess }) {
  const [upiId, setUpiId] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [countdown, setCountdown] = useState(4);
  const [paymentId, setPaymentId] = useState('');
  const [hasTriggeredSuccess, setHasTriggeredSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setHasTriggeredSuccess(false);
      setCountdown(4);
      setIsSuccess(false);
      setIsProcessing(false);
    }
  }, [isOpen]);

  useEffect(() => {
    let timer;
    if (isSuccess && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown(countdown - 1);
      }, 1000);
    } else if (isSuccess && countdown === 0 && !hasTriggeredSuccess) {
      setHasTriggeredSuccess(true);
      onPaymentSuccess(paymentId);
    }
    return () => clearTimeout(timer);
  }, [isSuccess, countdown, onPaymentSuccess, paymentId, hasTriggeredSuccess]);

  if (!isOpen) return null;

  const generatePaymentId = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = 'pay_';
    for (let i = 0; i < 14; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const handlePay = (e) => {
    e.preventDefault();
    if (!upiId && e.target.id === 'upi-form') return;
    
    setIsProcessing(true);
    
    // Simulate API delay
    setTimeout(() => {
      const generatedId = generatePaymentId();
      setPaymentId(generatedId);
      setIsProcessing(false);
      setIsSuccess(true);
    }, 2000);
  };

  return (
    <div className="razorpay-overlay">
      <div className="razorpay-modal">
        {/* Close Button */}
        {!isSuccess && (
          <button className="razorpay-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        )}

        {/* Razorpay Left Panel */}
        <div className="razorpay-left-panel">
          <div className="razorpay-merchant-header">
            <div className="merchant-logo">H</div>
            <div>
              <h3>Homeease Services</h3>
            </div>
          </div>
          
          <div className="razorpay-amount-box">
            <span className="price-summary-title">Price Summary</span>
            <span className="price-value">₹{totalAmount}</span>
          </div>

          <div className="razorpay-user-info">
            <span>Using as {phoneNumber || '+91 9999999999'}</span>
          </div>
          
          <div className="secured-by">
            Secured by <span>Razorpay</span>
          </div>
        </div>

        {/* Razorpay Right Panel */}
        <div className="razorpay-right-panel">
          {isProcessing ? (
            <div className="razorpay-processing">
              <div className="loader"></div>
              <p>Processing your payment...</p>
              <p className="subtext">Do not close this window or refresh the page</p>
            </div>
          ) : isSuccess ? (
            <div className="razorpay-success">
              <span className="redirect-timer">You will be redirected in {countdown} seconds</span>
              <h2>Payment Successful</h2>
              
              <div className="success-checkmark-wrapper">
                <div className="checkmark-circle">
                  <CheckCircle size={80} color="#10b981" />
                </div>
              </div>

              <div className="success-card">
                <div className="success-card-header">
                  <h4>Homeease Services</h4>
                  <span className="success-amount">₹{totalAmount}</span>
                </div>
                <p className="success-date">
                  {new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })},{' '}
                  {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <div className="success-upi-id">
                  <span>UPI</span>
                  <span className="upi-hash">{paymentId}</span>
                </div>
                <div className="support-link">
                  Visit razorpay.com/support for queries
                </div>
              </div>
            </div>
          ) : (
            <div className="razorpay-payment-options">
              <div className="payment-header">
                <h3>Payment Options</h3>
                <span className="test-mode-badge">Test Mode</span>
              </div>

              {/* UPI QR Code Block */}
              <div className="upi-qr-section">
                <h4>UPI QR</h4>
                <div className="qr-box-wrapper">
                  <div className="qr-box">
                    <QrCode size={120} />
                  </div>
                  <div className="qr-details">
                    <p>Scan the QR using any UPI App</p>
                    <div className="upi-icons">
                      <span className="upi-icon gpay">GPay</span>
                      <span className="upi-icon phonepe">PhonePe</span>
                      <span className="upi-icon paytm">Paytm</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pay with UPI ID/Number Form */}
              <form id="upi-form" onSubmit={handlePay} className="upi-id-section">
                <label htmlFor="upiIdInput">Pay with UPI ID / Number</label>
                <div className="upi-input-wrapper">
                  <input
                    id="upiIdInput"
                    type="text"
                    placeholder="e.g. mobileNumber@upi or upiid"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="razorpay-btn-submit">
                  Verify and Pay
                </button>
              </form>

              {/* Fast Direct Success Option for Quick Testing */}
              <button 
                type="button" 
                onClick={handlePay} 
                className="razorpay-btn-direct-success"
              >
                Simulate Direct Success (Fast Pay)
              </button>

              <div className="secured-badge">
                <Shield size={14} /> Secured by Razorpay
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
