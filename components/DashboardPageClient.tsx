'use client';

import React, { useState } from 'react';
import DashboardView from '@/components/DashboardView';
import WhatsAppPreviewModal from '@/components/WhatsAppPreviewModal';

export default function DashboardPageClient() {
  const [whatsAppModalData, setWhatsAppModalData] = useState<{
    isOpen: boolean;
    title: string;
    phoneNumber: string;
    messageText: string;
  }>({
    isOpen: false,
    title: '',
    phoneNumber: '',
    messageText: '',
  });

  const handleOpenWhatsAppModal = (
    title: string,
    phoneNumber: string,
    messageText: string
  ) => {
    setWhatsAppModalData({
      isOpen: true,
      title,
      phoneNumber,
      messageText,
    });
  };

  const handleCloseWhatsAppModal = () => {
    setWhatsAppModalData((prev) => ({ ...prev, isOpen: false }));
  };

  return (
    <>
      <DashboardView onViewWhatsAppMessage={handleOpenWhatsAppModal} />
      <WhatsAppPreviewModal
        isOpen={whatsAppModalData.isOpen}
        onClose={handleCloseWhatsAppModal}
        title={whatsAppModalData.title}
        phoneNumber={whatsAppModalData.phoneNumber}
        messageText={whatsAppModalData.messageText}
      />
    </>
  );
}
