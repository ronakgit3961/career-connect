import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import jobsReducer from '../store/slices/jobsSlice';
import cartReducer from '../store/slices/cartSlice';
import applicationsReducer from '../store/slices/applicationsSlice';
import asyncStateReducer from '../store/slices/asyncStateSlice';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthProvider } from '../context/AuthContext';
import { NotificationProvider } from '../context/NotificationContext';

export function createTestStore(preloadedState = {}) {
  return configureStore({
    reducer: {
      jobs: jobsReducer,
      cart: cartReducer,
      applications: applicationsReducer,
      asyncState: asyncStateReducer
    },
    preloadedState
  });
}

export function renderWithProviders(
  ui,
  {
    route = '/',
    preloadedState = {},
    store = createTestStore(preloadedState)
  } = {}
) {
  function Wrapper({ children }) {
    return (
      <Provider store={store}>
        <ThemeProvider>
          <AuthProvider>
            <NotificationProvider>
              <MemoryRouter
                initialEntries={[route]}
                future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
              >
                {children}
              </MemoryRouter>
            </NotificationProvider>
          </AuthProvider>
        </ThemeProvider>
      </Provider>
    );
  }

  return {
    store,
    ...render(ui, { wrapper: Wrapper })
  };
}
