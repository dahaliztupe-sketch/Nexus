'use client';
import { Joyride } from 'react-joyride';

export default function Tour() {
  const steps = [
    { target: '.pos-button', content: 'هنا يمكنك بدء عملية البيع' },
    { target: '.inventory-button', content: 'هنا يمكنك إدارة المخزون' },
  ];
  return <Joyride steps={steps} continuous showSkipButton />;
}
