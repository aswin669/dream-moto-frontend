'use client';

import ChildStoreRunner from '../../components/ChildStoreRunner';
import { MOTO_HTML } from '../../lib/motoMarkup';

export default function DreamMotoStorePage() {
  return (
    <ChildStoreRunner
      title="Dream Moto — Ride Beyond Limits | Premium Motorcycle Gear & Storefront"
      cssHref="/moto/styles.css"
      dataSrc="/moto/store-data.js"
      appSrc="/moto/app.js"
      markup={MOTO_HTML}
    />
  );
}
