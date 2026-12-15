'use client';

import React from 'react';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white py-5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-medium">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.png"
            alt="Seed of Glory International Schools Logo"
            className="w-6 h-6 object-contain"
          />
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>2026 © Seed of Glory International Schools</span>
        </div>
      </div>
    </footer>
  );
}
