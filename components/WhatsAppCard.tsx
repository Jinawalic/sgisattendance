'use client';

import React from 'react';
import {
  CheckCheck,
  Shield,
  Phone,
  Video,
  MoreVertical,
  Lock,
  ExternalLink,
} from 'lucide-react';
import { displayFormattedPhone } from '@/lib/mock-data';
import { buildWhatsAppForwardUrl } from '@/lib/whatsapp';

interface WhatsAppCardProps {
  recipient: string;
  phoneNumber: string;
  timestamp: string;
  messageText: string;
  delivered?: boolean;
}

export default function WhatsAppCard({
  recipient,
  phoneNumber,
  timestamp,
  messageText,
  delivered = false,
}: WhatsAppCardProps) {
  const forwardUrl = buildWhatsAppForwardUrl(phoneNumber, messageText);
  // Format simple WhatsApp markdown (*bold* and _italic_) into styled spans
  const renderFormattedMessage = (text: string) => {
    return text.split('\n').map((line, idx) => {
      // Bold replacer: *text*
      const parts = line.split(/(\*[^*]+\*|_[^_]+_)/g);
      return (
        <div key={idx} className="min-h-[1.25rem]">
          {parts.map((part, pIdx) => {
            if (part.startsWith('*') && part.endsWith('*')) {
              return (
                <strong key={pIdx} className="font-bold text-slate-900">
                  {part.slice(1, -1)}
                </strong>
              );
            }
            if (part.startsWith('_') && part.endsWith('_')) {
              return (
                <em key={pIdx} className="italic text-slate-600 text-xs">
                  {part.slice(1, -1)}
                </em>
              );
            }
            return <span key={pIdx}>{part}</span>;
          })}
        </div>
      );
    });
  };

  return (
    <div className="bg-[#EFEAE2] rounded-2xl border border-slate-300 shadow-md overflow-hidden max-w-md w-full mx-auto">
      {/* WhatsApp Chat Header */}
      <div className="bg-[#075E54] text-white px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-700 border-2 border-white/80 flex items-center justify-center font-bold text-sm shadow-inner">
            SG
          </div>
          <div>
            <div className="flex items-center gap-1.5 leading-tight">
              <span className="font-bold text-sm text-white">SmartGate NFC Bot</span>
              <span className="w-3.5 h-3.5 bg-emerald-500 rounded-full flex items-center justify-center text-[9px] text-white font-bold">
                ✓
              </span>
            </div>
            <p className="text-[11px] text-emerald-100 font-medium">
              To: {recipient} ({displayFormattedPhone(phoneNumber)})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-white/90">
          <Lock className="w-3.5 h-3.5 text-emerald-200" />
          <MoreVertical className="w-4 h-4 cursor-pointer" />
        </div>
      </div>

      {/* Encryption Banner */}
      <div className="px-4 py-2 text-center bg-[#FFEECD]/80 border-b border-amber-200/50">
        <p className="text-[10px] text-amber-900 font-medium flex items-center justify-center gap-1">
          <Lock className="w-2.5 h-2.5 text-amber-800" />
          <span>Messages are end-to-end encrypted. No school staff can read this.</span>
        </p>
      </div>

      {/* Chat Area & WhatsApp Message Bubble */}
      <div className="p-4 space-y-2 bg-[radial-gradient(#d3c7b6_1px,transparent_1px)] [background-size:16px_16px]">
        {/* Date pill */}
        <div className="flex justify-center mb-2">
          <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white/90 text-slate-600 shadow-2xs">
            Today
          </span>
        </div>

        {/* Incoming / Outgoing Bubble */}
        <div className="flex justify-start">
          <div className="bg-white rounded-xl rounded-tl-none p-3.5 max-w-[92%] shadow-sm border border-slate-200/80 text-xs sm:text-sm text-slate-800 space-y-1 relative">
            {renderFormattedMessage(messageText)}

            {/* Timestamp & Double Blue Check */}
            <div className="flex items-center justify-end gap-1 pt-1 text-[10px] text-slate-400 font-mono">
              <span>{timestamp}</span>
              <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Status Ribbon */}
      <div className="bg-slate-100 px-4 py-2.5 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-600 font-medium">
        <span className="flex items-center gap-1.5 text-emerald-700 font-bold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          {delivered ? 'WhatsApp Notification Dispatched' : 'Ready to Forward via WhatsApp'}
        </span>
        {forwardUrl ? (
          <a
            href={forwardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 font-semibold underline"
          >
            Open WhatsApp
            <ExternalLink className="w-3 h-3" />
          </a>
        ) : (
          <span className="text-slate-400">No Parent Number</span>
        )}
      </div>
    </div>
  );
}
