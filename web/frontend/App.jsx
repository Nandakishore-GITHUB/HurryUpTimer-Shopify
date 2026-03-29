import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { NavMenu } from '@shopify/app-bridge-react';
import Dashboard from './pages/Dashboard';
import TimerForm from './pages/TimerForm';

export default function App() {
  return (
    <>
      <NavMenu>
        <a href="/" rel="home">Dashboard</a>
        <a href="/timers/new">Create Timer</a>
      </NavMenu>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/timers/new" element={<TimerForm />} />
        <Route path="/timers/:id/edit" element={<TimerForm />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
