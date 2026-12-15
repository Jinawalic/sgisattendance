'use client';

import React from 'react';
import { X } from 'lucide-react';
import WhatsAppCard from './WhatsAppCard';

interface WhatsAppPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  phoneNumber: string;
  messageText: string;
  timestamp?: string;
}

export default function WhatsAppPreviewModal({
  isOpen,
  onClose,
  title,
  phoneNumber,
  messageText,
  timestamp = 'Today',
}: WhatsAppPreviewModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden relative">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 p-2 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <WhatsAppCard
          recipient={title}
          phoneNumber={phoneNumber}
          timestamp={timestamp}
          messageText={messageText}
        />
      </div>
    </div>
  );
}
