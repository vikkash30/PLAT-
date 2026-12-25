import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { CashierApp } from './portals/CashierApp';
import { CustomerApp } from './portals/CustomerApp';
import { KitchenApp } from './portals/KitchenApp';
import './index.css';

/**
 * One shared codebase, three independently-served portals. Which portal boots
 * is decided by VITE_PORTAL (set per dev server / build in package.json).
 */
const PORTAL = import.meta.env.VITE_PORTAL ?? 'customer';

const Portal =
  PORTAL === 'kitchen' ? KitchenApp : PORTAL === 'cashier' ? CashierApp : CustomerApp;

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <Portal />
    </BrowserRouter>
  </React.StrictMode>,
);
