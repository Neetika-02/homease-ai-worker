import React, { createContext, useState, useEffect } from 'react';

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(() => {
    const savedCart = localStorage.getItem('cart');
    return savedCart ? JSON.parse(savedCart) : [];
  });

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cartItems));
  }, [cartItems]);

  const addToCart = (service) => {
    setCartItems((prevItems) => {
      const exists = prevItems.some((item) => item._id === service._id);
      if (exists) return prevItems; // Prevent duplicates in cart
      return [...prevItems, service];
    });
  };

  const removeFromCart = (id) => {
    setCartItems((prevItems) => prevItems.filter((item) => item._id !== id));
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const getSubtotal = () => {
    return cartItems.reduce((acc, item) => acc + item.price, 0);
  };

  const SERVICE_CHARGES = 200;

  const getTotal = () => {
    const subtotal = getSubtotal();
    return subtotal > 0 ? subtotal + SERVICE_CHARGES : 0;
  };

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      clearCart,
      getSubtotal,
      serviceCharges: SERVICE_CHARGES,
      getTotal
    }}>
      {children}
    </CartContext.Provider>
  );
};
